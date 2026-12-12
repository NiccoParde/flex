import SwiftUI
import WidgetKit

@main
struct FlexWidgets: WidgetBundle {
    var body: some Widget {
        WorkoutLive()
        DayWidget()
        KcalWidget()
        StepsWidget()
        MacroWidget()
        ActionsWidget()
    }
}

private struct Entry: TimelineEntry {
    let date: Date
    let values: [String: Int]
    static let sample = Entry(date: .now, values: [
        "kcalLeft": 1250, "kcalPct": 55, "steps": 6240, "stepGoal": 8000,
        "workouts": 3, "waterMl": 1500, "protein": 85, "proteinGoal": 130,
        "carbs": 140, "carbsGoal": 260, "fat": 32, "fatGoal": 65
    ])
}

private struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> Entry { .sample }
    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
        completion(context.isPreview ? .sample : current())
    }
    private func current() -> Entry {
        let saved = WidgetStore.defaults?.dictionary(forKey: WidgetStore.key)
        let values = saved?["day"] as? String == WidgetStore.day
            ? saved?["values"] as? [String: Int] : nil
        return Entry(date: .now, values: values ?? [:])
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        let midnight = Calendar.current.dateInterval(of: .day, for: .now)!.end
        completion(Timeline(entries: [current(), Entry(date: midnight, values: [:])], policy: .atEnd))
    }
}

private struct DayWidget: HomeWidget {
    let kind = "day"
    let title = "Giornata"
    let detail = "Calorie, passi, acqua e allenamenti."
}

private struct KcalWidget: HomeWidget {
    let kind = "kcal"
    let title = "Calorie"
    let detail = "Quanto resta del tuo obiettivo."
}

private struct StepsWidget: HomeWidget {
    let kind = "steps"
    let title = "Passi"
    let detail = "I passi di oggi rispetto al traguardo."
}

private struct MacroWidget: HomeWidget {
    let kind = "macro"
    let title = "Macronutrienti"
    let detail = "Proteine, carboidrati e grassi."
}

private struct ActionsWidget: HomeWidget {
    let kind = "actions"
    let title = "Azioni rapide"
    let detail = "Apri pasto, allenamento o peso."
}

private protocol HomeWidget: Widget {
    var kind: String { get }
    var title: String { get }
    var detail: String { get }
}

extension HomeWidget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "Flex." + kind, provider: Provider()) { entry in
            Panel(kind: kind, values: entry.values)
                .containerBackground(for: .widget) {
                    LinearGradient(colors: [Color(red: 0.09, green: 0.12, blue: 0.16), .black],
                                   startPoint: .topLeading, endPoint: .bottomTrailing)
                }
        }
        .configurationDisplayName(title)
        .description(detail)
        .supportedFamilies([kind == "steps" || kind == "kcal" ? .systemSmall : .systemMedium])
    }
}

private struct Panel: View {
    let kind: String
    let values: [String: Int]
    func n(_ key: String) -> Int { values[key] ?? 0 }
    func url(_ route: String) -> URL { URL(string: "app.forma.fitness://open/" + route)! }

    var body: some View {
        Group {
            if kind == "actions" {
                HStack(spacing: 8) {
                    action("Pasto", "fork.knife", "meal", .orange)
                    action("Allena", "dumbbell.fill", "workout", .mint)
                    action("Peso", "scalemass.fill", "weight", .cyan)
                }
            } else if values.isEmpty {
                VStack(spacing: 8) {
                    Image(systemName: "lock.circle.fill").font(.title).foregroundStyle(.mint)
                    Text("Apri Flex").bold()
                }.widgetURL(url("oggi"))
            } else {
                metrics.privacySensitive().widgetURL(url(kind == "day" ? "oggi" : kind == "steps" ? "corpo" : "cibo"))
            }
        }.foregroundStyle(.white).monospacedDigit().minimumScaleFactor(0.7)
    }

    @ViewBuilder var metrics: some View {
        if kind == "macro" {
            VStack(spacing: 9) {
                bar("Proteine", "protein", .pink)
                bar("Carboidrati", "carbs", .orange)
                bar("Grassi", "fat", .cyan)
            }
        } else if kind == "day" {
            HStack(spacing: 20) {
                ring.frame(width: 108)
                VStack(alignment: .leading, spacing: 9) {
                    Text("OGGI").font(.caption2.bold()).tracking(1.5).foregroundStyle(.mint)
                    Label("\(n("steps")) passi", systemImage: "figure.walk")
                    Label("\(n("waterMl")) ml", systemImage: "drop.fill")
                    Label("\(n("workouts")) in settimana", systemImage: "dumbbell.fill")
                }.font(.caption.bold()).lineLimit(1)
            }
        } else {
            ring
        }
    }

    var ring: some View {
        let walking = kind == "steps"
        let fraction = walking ? Double(n("steps")) / Double(max(1, n("stepGoal"))) : Double(n("kcalPct")) / 100
        let color: Color = walking ? .mint : .orange
        return ZStack {
            Circle().stroke(color.opacity(0.18), lineWidth: 9)
            Circle().trim(from: 0, to: CGFloat(min(1, max(0, fraction))))
                .stroke(color, style: StrokeStyle(lineWidth: 9, lineCap: .round)).rotationEffect(.degrees(-90))
            VStack(spacing: 2) {
                Image(systemName: walking ? "figure.walk" : "flame.fill").foregroundStyle(color)
                Text((walking ? n("steps") : abs(n("kcalLeft"))).formatted()).font(.title2.bold())
                Text(walking ? "passi" : n("kcalLeft") < 0 ? "kcal oltre" : "kcal rimaste").font(.caption2)
            }.lineLimit(1)
        }.aspectRatio(1, contentMode: .fit).padding(5)
    }

    func bar(_ label: String, _ key: String, _ color: Color) -> some View {
        let goal = n(key + "Goal")
        return VStack(spacing: 3) {
            HStack { Text(label); Spacer(); Text("\(n(key)) / \(goal) g") }.font(.caption.bold())
            ProgressView(value: min(1, Double(n(key)) / Double(max(1, goal)))).tint(color)
        }
    }

    func action(_ label: String, _ symbol: String, _ route: String, _ color: Color) -> some View {
        Link(destination: url(route)) {
            VStack(spacing: 10) {
                Image(systemName: symbol).font(.title2).foregroundStyle(color)
                Text(label).font(.caption.bold())
            }.frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(color.opacity(0.13), in: RoundedRectangle(cornerRadius: 19))
        }
    }
}
