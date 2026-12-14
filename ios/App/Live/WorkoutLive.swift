import ActivityKit
import SwiftUI
import WidgetKit

private struct Clock: View {
    let state: WorkoutAttributes.ContentState
    let stale: Bool
    var body: some View {
        Group {
            if let stop = state.pausedAt {
                let seconds = max(0, Int(stop.timeIntervalSince(state.start)))
                Text(String(format: "%d:%02d", seconds / 60, seconds % 60))
            } else if let end = state.restEnd, !stale, end > state.start {
                Text(timerInterval: state.start...max(state.start, end), countsDown: true)
                    .foregroundStyle(.mint)
            } else {
                Text(state.start, style: .timer)
            }
        }.monospacedDigit().lineLimit(1).minimumScaleFactor(0.7)
    }
}

struct WorkoutLive: Widget {
    let destination = URL(string: "app.forma.fitness://open/workout")
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: WorkoutAttributes.self) { context in
            HStack(spacing: 14) {
                Image(systemName: "dumbbell.fill").font(.title).foregroundStyle(.mint)
                VStack(alignment: .leading) {
                    Text(context.state.pausedAt != nil ? "Flex · In pausa" : context.state.restEnd != nil && !context.isStale ? "Flex · Recupero" : "Flex · Allenamento").bold()
                    Text("\(context.state.sets) serie completate").font(.caption)
                }
                Spacer()
                Clock(state: context.state, stale: context.isStale).font(.title2.bold()).frame(width: 108)
            }
            .foregroundStyle(.white).padding().activityBackgroundTint(.black)
            .widgetURL(destination)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label("Flex", systemImage: "dumbbell.fill").foregroundStyle(.mint)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Clock(state: context.state, stale: context.isStale).frame(width: 86)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    HStack {
                        Text(context.state.pausedAt != nil ? "In pausa" : context.state.restEnd != nil && !context.isStale ? "Recupero" : "Allenamento")
                        Spacer()
                        Text("\(context.state.sets) serie").bold()
                    }.padding(.horizontal)
                }
            } compactLeading: {
                Image(systemName: context.state.pausedAt == nil ? "dumbbell.fill" : "pause.fill").foregroundStyle(.mint)
            } compactTrailing: {
                Clock(state: context.state, stale: context.isStale).frame(width: 62)
            } minimal: {
                Image(systemName: context.state.pausedAt == nil ? "dumbbell.fill" : "pause.fill")
            }.widgetURL(destination).keylineTint(.mint)
        }
    }
}
