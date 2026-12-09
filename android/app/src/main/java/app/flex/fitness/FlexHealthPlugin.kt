package app.flex.fitness

import androidx.activity.result.ActivityResult
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.BodyFatRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HydrationRecord
import androidx.health.connect.client.records.MealType
import androidx.health.connect.client.records.NutritionRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.units.Energy
import androidx.health.connect.client.units.Mass
import androidx.health.connect.client.units.Percentage
import androidx.health.connect.client.units.Volume
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import java.time.Instant
import java.time.ZoneId
import kotlin.reflect.KClass
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import org.json.JSONObject

/**
 * Scrittura su Health Connect. Ogni dato porta un identificativo di Flex (clientRecordId):
 * riscriverlo lo aggiorna invece di duplicarlo, e si può togliere quando viene eliminato nell'app.
 */
@CapacitorPlugin(name = "FlexHealth")
class FlexHealthPlugin : Plugin() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    /** nomi usati dalla parte web */
    private val types: Map<String, KClass<out Record>> = linkedMapOf(
        "weight" to WeightRecord::class,
        "bodyFat" to BodyFatRecord::class,
        "sleep" to SleepSessionRecord::class,
        "water" to HydrationRecord::class,
        "workout" to ExerciseSessionRecord::class,
        "food" to NutritionRecord::class,
    )

    override fun handleOnDestroy() {
        scope.cancel()
        super.handleOnDestroy()
    }

    private fun available() = HealthConnectClient.getSdkStatus(context) == HealthConnectClient.SDK_AVAILABLE

    private fun withClient(call: PluginCall, block: suspend (HealthConnectClient) -> Unit) {
        if (!available()) {
            call.reject("Health Connect non disponibile")
            return
        }
        scope.launch {
            try {
                block(HealthConnectClient.getOrCreate(context))
            } catch (e: Exception) {
                call.reject(e.message ?: "Operazione su Health Connect non riuscita", e)
            }
        }
    }

    /** tipi che l'utente permette di scrivere */
    private suspend fun granted(client: HealthConnectClient): Set<String> {
        val have = client.permissionController.getGrantedPermissions()
        return types.filter { HealthPermission.getWritePermission(it.value) in have }.keys
    }

    private fun resolveGranted(call: PluginCall) = withClient(call) { client ->
        val list = JSArray()
        granted(client).forEach { list.put(it) }
        call.resolve(JSObject().put("granted", list))
    }

    @PluginMethod
    fun writeStatus(call: PluginCall) {
        resolveGranted(call)
    }

    @PluginMethod
    fun requestWrite(call: PluginCall) {
        if (!available()) {
            call.reject("Health Connect non disponibile")
            return
        }
        val permissions = types.values.map { HealthPermission.getWritePermission(it) }.toSet()
        val intent = PermissionController.createRequestPermissionResultContract().createIntent(context, permissions)
        try {
            startActivityForResult(call, intent, "permissionResult")
        } catch (e: Exception) {
            call.reject("Richiesta dei permessi non riuscita", e)
        }
    }

    @ActivityCallback
    private fun permissionResult(call: PluginCall?, result: ActivityResult) {
        if (call != null) resolveGranted(call)
    }

    /** `records` da scrivere o aggiornare, `remove` da togliere; risponde con gli identificativi riusciti */
    @PluginMethod
    fun push(call: PluginCall) = withClient(call) { client ->
        val allowed = granted(client)
        val written = JSArray()
        val removed = JSArray()
        var error = ""
        val version = System.currentTimeMillis()

        for ((type, list) in objects(call.getArray("records")).groupBy { it.getString("type") }) {
            if (type !in allowed) continue
            try {
                for (chunk in list.chunked(500)) {
                    client.insertRecords(chunk.map { record(it, version) })
                    chunk.forEach { written.put(it.getString("id")) }
                }
            } catch (e: Exception) {
                error = e.message ?: type
            }
        }
        for ((type, list) in objects(call.getArray("remove")).groupBy { it.getString("type") }) {
            val kind = types[type] ?: continue
            if (type !in allowed) continue
            try {
                val ids = list.map { it.getString("id") }
                client.deleteRecords(kind, emptyList(), ids)
                ids.forEach { removed.put(it) }
            } catch (e: Exception) {
                error = e.message ?: type
            }
        }
        call.resolve(JSObject().put("written", written).put("removed", removed).put("error", error))
    }

    private fun objects(array: JSArray?): List<JSONObject> =
        if (array == null) emptyList() else (0 until array.length()).map { array.getJSONObject(it) }

    /** discipline di Flex (src/lib/sports.ts) → tipi di Health Connect; senza disciplina è una sessione di pesi */
    private fun exerciseType(sport: String): Int = when (sport) {
        "" -> ExerciseSessionRecord.EXERCISE_TYPE_STRENGTH_TRAINING
        "corsa" -> ExerciseSessionRecord.EXERCISE_TYPE_RUNNING
        "camminata" -> ExerciseSessionRecord.EXERCISE_TYPE_WALKING
        "bici" -> ExerciseSessionRecord.EXERCISE_TYPE_BIKING
        "cyclette" -> ExerciseSessionRecord.EXERCISE_TYPE_BIKING_STATIONARY
        "nuoto" -> ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_POOL
        "vogatore" -> ExerciseSessionRecord.EXERCISE_TYPE_ROWING_MACHINE
        "ellittica" -> ExerciseSessionRecord.EXERCISE_TYPE_ELLIPTICAL
        "scale" -> ExerciseSessionRecord.EXERCISE_TYPE_STAIR_CLIMBING
        "hiit" -> ExerciseSessionRecord.EXERCISE_TYPE_HIGH_INTENSITY_INTERVAL_TRAINING
        "judo", "karate", "taekwondo", "bjj", "lotta", "kickboxing", "mma" -> ExerciseSessionRecord.EXERCISE_TYPE_MARTIAL_ARTS
        "boxe" -> ExerciseSessionRecord.EXERCISE_TYPE_BOXING
        "scherma" -> ExerciseSessionRecord.EXERCISE_TYPE_FENCING
        "calcio", "calcetto" -> ExerciseSessionRecord.EXERCISE_TYPE_SOCCER
        "basket" -> ExerciseSessionRecord.EXERCISE_TYPE_BASKETBALL
        "pallavolo" -> ExerciseSessionRecord.EXERCISE_TYPE_VOLLEYBALL
        "rugby" -> ExerciseSessionRecord.EXERCISE_TYPE_RUGBY
        "pallamano" -> ExerciseSessionRecord.EXERCISE_TYPE_HANDBALL
        "pallanuoto" -> ExerciseSessionRecord.EXERCISE_TYPE_WATER_POLO
        "tennis" -> ExerciseSessionRecord.EXERCISE_TYPE_TENNIS
        "padel" -> ExerciseSessionRecord.EXERCISE_TYPE_RACQUETBALL
        "badminton" -> ExerciseSessionRecord.EXERCISE_TYPE_BADMINTON
        "pingpong" -> ExerciseSessionRecord.EXERCISE_TYPE_TABLE_TENNIS
        "squash" -> ExerciseSessionRecord.EXERCISE_TYPE_SQUASH
        "trekking" -> ExerciseSessionRecord.EXERCISE_TYPE_HIKING
        "arrampicata" -> ExerciseSessionRecord.EXERCISE_TYPE_ROCK_CLIMBING
        "sci" -> ExerciseSessionRecord.EXERCISE_TYPE_SKIING
        "snowboard" -> ExerciseSessionRecord.EXERCISE_TYPE_SNOWBOARDING
        "pattinaggio" -> ExerciseSessionRecord.EXERCISE_TYPE_SKATING
        "kayak" -> ExerciseSessionRecord.EXERCISE_TYPE_PADDLING
        "surf" -> ExerciseSessionRecord.EXERCISE_TYPE_SURFING
        "golf" -> ExerciseSessionRecord.EXERCISE_TYPE_GOLF
        "yoga" -> ExerciseSessionRecord.EXERCISE_TYPE_YOGA
        "pilates" -> ExerciseSessionRecord.EXERCISE_TYPE_PILATES
        "stretching" -> ExerciseSessionRecord.EXERCISE_TYPE_STRETCHING
        "danza" -> ExerciseSessionRecord.EXERCISE_TYPE_DANCING
        "ginnastica" -> ExerciseSessionRecord.EXERCISE_TYPE_GYMNASTICS
        else -> ExerciseSessionRecord.EXERCISE_TYPE_OTHER_WORKOUT
    }

    private fun record(o: JSONObject, version: Long): Record {
        val start = Instant.ofEpochMilli(o.getLong("start"))
        val end = Instant.ofEpochMilli(o.getLong("end"))
        val rules = ZoneId.systemDefault().rules
        val from = rules.getOffset(start)
        val to = rules.getOffset(end)
        val meta = Metadata.manualEntry(clientRecordId = o.getString("id"), clientRecordVersion = version)
        val value = o.optDouble("value", 0.0)
        return when (o.getString("type")) {
            "weight" -> WeightRecord(time = start, zoneOffset = from, weight = Mass.kilograms(value), metadata = meta)
            "bodyFat" -> BodyFatRecord(time = start, zoneOffset = from, percentage = Percentage(value), metadata = meta)
            "sleep" -> SleepSessionRecord(startTime = start, startZoneOffset = from, endTime = end, endZoneOffset = to, metadata = meta)
            "water" -> HydrationRecord(startTime = start, startZoneOffset = from, endTime = end, endZoneOffset = to, volume = Volume.liters(value), metadata = meta)
            "workout" -> ExerciseSessionRecord(
                startTime = start,
                startZoneOffset = from,
                endTime = end,
                endZoneOffset = to,
                exerciseType = exerciseType(o.optString("sport")),
                title = o.optString("title"),
                metadata = meta,
            )
            "food" -> NutritionRecord(
                startTime = start,
                startZoneOffset = from,
                endTime = end,
                endZoneOffset = to,
                energy = Energy.kilocalories(value),
                protein = Mass.grams(o.optDouble("p", 0.0)),
                totalCarbohydrate = Mass.grams(o.optDouble("c", 0.0)),
                totalFat = Mass.grams(o.optDouble("f", 0.0)),
                name = o.optString("title"),
                mealType = when (o.optString("meal")) {
                    "colazione" -> MealType.MEAL_TYPE_BREAKFAST
                    "pranzo" -> MealType.MEAL_TYPE_LUNCH
                    "cena" -> MealType.MEAL_TYPE_DINNER
                    else -> MealType.MEAL_TYPE_SNACK
                },
                metadata = meta,
            )
            else -> throw IllegalArgumentException("Tipo di dato non gestito")
        }
    }
}
