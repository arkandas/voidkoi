import AppKit

/// The suite's apps, in the order its rail has until an account sets its own.
struct SuiteApp: Equatable {
    let id: String
    let name: String

    var path: String { "/" + id }

    static let all: [SuiteApp] = [
        SuiteApp(id: "notes", name: "Notes"),
        SuiteApp(id: "tasks", name: "Tasks"),
        SuiteApp(id: "files", name: "Files"),
        SuiteApp(id: "utilikit", name: "Utilikit"),
        SuiteApp(id: "habits", name: "Habits"),
        SuiteApp(id: "talk", name: "Talk"),
        SuiteApp(id: "wiki", name: "Wiki"),
        SuiteApp(id: "projects", name: "Projects"),
    ]

    static let files = all.first { $0.id == "files" }!

    /// The apps the Go and Dock menus list: the ones the account uses, in the order
    /// it keeps them, as the page last said. Every app until a page has said.
    @MainActor
    static var shown: [SuiteApp] {
        let known = Settings.shared.apps.compactMap { id in all.first { $0.id == id } }
        return known.isEmpty ? all : known
    }

    /// Takes the account's apps from the page, or none once nobody is signed in,
    /// and puts the menus in step. Ids this build doesn't know are left out.
    @MainActor
    static func show(_ ids: [String]) {
        var known: [String] = []
        for id in ids where all.contains(where: { $0.id == id }) && !known.contains(id) { known.append(id) }
        guard known != Settings.shared.apps else { return }
        Settings.shared.apps = known
        (NSApp.delegate as? AppDelegate)?.refreshAppItems()
    }

    /// The app a page belongs to, from its path.
    static func of(path: String) -> SuiteApp? {
        all.first { path == $0.path || path.hasPrefix($0.path + "/") }
    }

    /// Its icon at the given size, from Resources.
    @MainActor
    func icon(size: CGFloat) -> NSImage? {
        guard let source = Bundle.main.image(forResource: id), let image = source.copy() as? NSImage else { return nil }
        image.size = NSSize(width: size, height: size)
        return image
    }
}
