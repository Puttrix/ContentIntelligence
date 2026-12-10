using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;

namespace ContentIntelligence.Cms.Optimizely;

/// <summary>
/// Maps the package's attribute-routed controllers (the API, the dashboard page and the Insights
/// gadget page), so a site doesn't need <c>endpoints.MapControllers()</c> (US-1237): Optimizely's
/// <c>MapContent()</c> doesn't map them, and the Alloy template has no <c>MapControllers()</c>.
/// <para>
/// Runs after the site's own pipeline and adds to the endpoint routes the site's <c>UseRouting()</c>
/// set up, which the routing middleware reads when the pipeline is built, so the routes match like
/// the site's own. <c>MapControllers()</c> reuses the existing controller route source, so a site
/// that calls it as well gets no duplicates. A site without endpoint routing is left alone.
/// </para>
/// </summary>
internal sealed class ContentIntelligenceEndpoints : IStartupFilter
{
    // The key UseRouting() stores its endpoint route builder under (ASP.NET Core's EndpointRoutingApplicationBuilderExtensions).
    internal const string EndpointRouteBuilderKey = "__EndpointRouteBuilder";

    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        next(app);
        if (app.Properties.ContainsKey(EndpointRouteBuilderKey))
            app.UseEndpoints(endpoints => endpoints.MapControllers());
    };
}
