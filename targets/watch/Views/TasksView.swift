import SwiftUI

struct TaskRow: View {
    let task: WTask
    var body: some View {
        let tint = Color(hex: task.color).adjusted(0.3)
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 6) {
                Text(task.emoji).font(.system(size: 16))
                Text(task.subject).font(.sn(13, .semibold)).foregroundStyle(tint).lineLimit(1)
                Spacer(minLength: 0)
                Text(relativeDay(task.dueDate)).font(.sn(11, .medium)).foregroundStyle(.secondary)
            }
            Text(task.title).font(.sn(14, .medium)).lineLimit(3)
            if let ref = task.ref {
                Label(ref, systemImage: "book.closed.fill")
                    .font(.sn(12, .semibold)).foregroundStyle(tint)
                    .padding(.horizontal, 8).padding(.vertical, 3)
                    .background(tint.opacity(0.18), in: Capsule())
            }
        }
        .padding(10)
        .background {
            RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Color(white: 0.11))
                .overlay(alignment: .top) {
                    LinearGradient(colors: [Color(hex: task.color).opacity(0.18), .clear], startPoint: .top, endPoint: .bottom)
                        .frame(height: 50).clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
                }
        }
    }
}

struct TasksView: View {
    @EnvironmentObject var store: WatchStore

    var body: some View {
        ScrollView {
            LazyVStack(spacing: 8) {
                if store.snapshot.tasks.isEmpty { EmptyState(icon: "checkmark.circle", title: "Rien à faire !") }
                ForEach(store.snapshot.tasks) { TaskRow(task: $0) }
            }
        }
        .navigationTitle("Tâches")
    }
}
