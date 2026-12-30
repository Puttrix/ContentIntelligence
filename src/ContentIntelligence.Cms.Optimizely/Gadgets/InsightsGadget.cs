using ContentIntelligence.Cms.Optimizely.Controllers;
using EPiServer.Shell;
using EPiServer.Shell.ViewComposition;

namespace ContentIntelligence.Cms.Optimizely.Gadgets;

/// <summary>
/// "Insights" gadget in the edit UI's assets pane (US-1136; titled "Insights" since US-1487, with the
/// product named in its description, which the "Add Gadgets" list shows).
/// CMS 13.5's edit UI is still Dojo-based, so this is the CMS 12-style iframe component:
/// the edit UI loads <see cref="InsightsPageController"/> with <c>?id=</c> of the content
/// being edited and reloads it when the editor moves to another item. Found by the CMS's
/// type scanner like the menu provider; no module registration needed.
/// Editors with a saved personal layout add it via "Add Gadgets".
/// </summary>
[SiteIFrameComponent(
    Url = "/" + InsightsPageController.Path,
    Title = "Insights",
    Description = "Content Intelligence: analytics for the page being edited",
    Categories = "content",
    PlugInAreas = PlugInArea.AssetsDefaultGroup,
    MinHeight = 300,
    MaxHeight = 800)]
public sealed class InsightsGadget;

/// <summary>
/// Like <see cref="IFrameComponentAttribute"/> (same Dojo widget and settings), but for a
/// site-relative URL. The built-in attribute resolves relative URLs against the attributed
/// assembly's shell module (<c>Paths.ToResource</c>), and this add-on deliberately registers
/// none (see <see cref="ContentIntelligenceServiceCollectionExtensions"/>) - so with it, the
/// lookup throws and takes the whole edit UI down (seen live on CMS 13.5.0).
/// </summary>
[AttributeUsage(AttributeTargets.Class)]
public sealed class SiteIFrameComponentAttribute : ComponentAttribute
{
    public const string IFrameWidgetType = "epi/shell/component/IFrameContextComponent";

    public override string WidgetType
    {
        get => IFrameWidgetType;
        set { }
    }

    /// <summary>Site-relative URL of the page to show, e.g. "/content-intelligence/insights".</summary>
    public string Url { get; set; } = "";

    public int MinHeight { get; set; } = 100;

    public int MaxHeight { get; set; } = 500;

    public override IComponentDefinition CreateComponentDefinition(Type attributedType)
    {
        // The widget appends ?uri=...&id=... of the current edit context, and reloads on change.
        Settings["urlTemplate"] = Url;
        Settings["reloadOnContextChange"] = true;
        Settings["keepUrlOnContextChange"] = false;
        Settings["minHeight"] = MinHeight;
        Settings["maxHeight"] = MaxHeight;
        return base.CreateComponentDefinition(attributedType);
    }
}
