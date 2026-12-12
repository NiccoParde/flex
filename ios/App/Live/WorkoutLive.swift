import ActivityKit
import SwiftUI
import WidgetKit

private struct Clock: View {
    let state: WorkoutAttributes.ContentState
    var body: some View {
        Group {
            if let stop = state.pausedAt {
                let seconds = max(0, Int(stop.timeIntervalSince(state.start)))
                Text(String(format: "%d:%02d", seconds / 60, seconds % 60))
            } else {
                Text(state.start, style: .timer)
            }
        }.monospacedDigit().lineLimit(1).minimumScaleFactor(0.7)
    }
}

@main
struct WorkoutLive: Widget {
    let destination = URL(string: "app.forma.fitness://open/workout")
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: WorkoutAttributes.self) { context in
            HStack(spacing: 14) {
                Image(systemName: "dumbbell.fill").font(.title).foregroundStyle(.mint)
                VStack(alignment: .leading) {
                    Text(context.state.pausedAt == nil ? "Flex · Allenamento" : "Flex · In pausa").bold()
                    Text("\(context.state.sets) serie completate").font(.caption)
                }
                Spacer()
                Clock(state: context.state).font(.title2.bold()).frame(width: 108)
            }
            .foregroundStyle(.white).padding().activityBackgroundTint(.black)
            .widgetURL(destination)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label("Flex", systemImage: "dumbbell.fill").foregroundStyle(.mint)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Clock(state: context.state).frame(width: 86)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    HStack {
                        Text(context.state.pausedAt == nil ? "Allenamento" : "In pausa")
                        Spacer()
                        Text("\(context.state.sets) serie").bold()
                    }.padding(.horizontal)
                }
            } compactLeading: {
                Image(systemName: context.state.pausedAt == nil ? "dumbbell.fill" : "pause.fill").foregroundStyle(.mint)
            } compactTrailing: {
                Clock(state: context.state).frame(width: 62)
            } minimal: {
                Image(systemName: context.state.pausedAt == nil ? "dumbbell.fill" : "pause.fill")
            }.widgetURL(destination).keylineTint(.mint)
        }
    }
}
