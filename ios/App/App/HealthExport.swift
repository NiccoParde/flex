import Capacitor
import Foundation
import HealthKit

// This bridge only writes the samples explicitly selected on the export screen.
@objc(HealthExport)
public final class HealthExport: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "HealthExport"
    public let jsName = "HealthExport"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise)
    ]
    private let store = HKHealthStore()
    private let quantities: [String: (HKQuantityTypeIdentifier, HKUnit)] = [
        "weight": (.bodyMass, .gramUnit(with: .kilo)),
        "fat": (.bodyFatPercentage, .percent()),
        "water": (.dietaryWater, .literUnit(with: .milli)),
        "energy": (.dietaryEnergyConsumed, .kilocalorie()),
        "protein": (.dietaryProtein, .gram()),
        "carbs": (.dietaryCarbohydrates, .gram()),
        "lipids": (.dietaryFatTotal, .gram())
    ]

    private func sample(_ row: JSObject, version: Int) -> HKSample? {
        guard let kind = row["kind"] as? String, let id = row["id"] as? String,
              !id.isEmpty, id.count < 200,
              let from = row["start"] as? NSNumber, let to = row["end"] as? NSNumber else { return nil }
        let start = Date(timeIntervalSince1970: from.doubleValue / 1000)
        let end = Date(timeIntervalSince1970: to.doubleValue / 1000)
        guard start.timeIntervalSince1970 > 0, end >= start, end <= Date() else { return nil }
        let metadata: [String: Any] = [
            HKMetadataKeySyncIdentifier: "flex.\(kind).\(id)",
            HKMetadataKeySyncVersion: NSNumber(value: version),
            HKMetadataKeyWasUserEntered: true
        ]
        if kind == "sleep" {
            guard let type = HKObjectType.categoryType(forIdentifier: .sleepAnalysis),
                  end > start, end.timeIntervalSince(start) <= 86400 else { return nil }
            return HKCategorySample(type: type, value: HKCategoryValueSleepAnalysis.asleepUnspecified.rawValue,
                                    start: start, end: end, metadata: metadata)
        }
        if kind == "workout" {
            guard end > start else { return nil }
            let sports: [String: HKWorkoutActivityType] = [
                "corsa": .running, "camminata": .walking, "bici": .cycling, "nuoto": .swimming,
                "yoga": .yoga, "pilates": .pilates, "tennis": .tennis, "calcio": .soccer,
                "basket": .basketball, "trekking": .hiking, "pesi": .traditionalStrengthTraining
            ]
            let activity = sports[row["sport"] as? String ?? ""] ?? .other
            return HKWorkout(activityType: activity, start: start, end: end, duration: end.timeIntervalSince(start),
                             totalEnergyBurned: nil, totalDistance: nil, metadata: metadata)
        }
        guard let (identifier, unit) = quantities[kind],
              let type = HKObjectType.quantityType(forIdentifier: identifier),
              let number = row["value"] as? NSNumber, number.doubleValue.isFinite,
              number.doubleValue > 0, kind != "fat" || number.doubleValue <= 100 else { return nil }
        let value = kind == "fat" ? number.doubleValue / 100 : number.doubleValue
        return HKQuantitySample(type: type, quantity: HKQuantity(unit: unit, doubleValue: value),
                                start: start, end: end, metadata: metadata)
    }

    @objc func save(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable(),
              let rows = call.getArray("records", JSObject.self), !rows.isEmpty else {
            call.reject("Dati o Salute non disponibili.")
            return
        }
        let version = Int(Date().timeIntervalSince1970 * 1000)
        let samples = rows.compactMap { sample($0, version: version) }
        guard samples.count == rows.count else {
            call.reject("Controlla i valori e gli orari prima di riprovare.")
            return
        }
        Task { @MainActor in
            do {
                let types = Set(samples.map { $0.sampleType })
                try await store.requestAuthorization(toShare: types, read: [])
                let permitted = samples.filter { store.authorizationStatus(for: $0.sampleType) == .sharingAuthorized }
                if !permitted.isEmpty { try await store.save(permitted) }
                call.resolve(["saved": permitted.count, "unverified": samples.count - permitted.count])
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }
}
