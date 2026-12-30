using System.Security.Claims;
using ContentIntelligence.Assistant;
using EPiServer.Security;

namespace InstallTest;

/// <summary>
/// Install test scaffolding for the Mark add-on (US-1374), not package setup. Only Mark sends a valid Opti ID token,
/// so the test can't call the tools over HTTP with figures. Instead, GET /install-test/mark?tool=ci_site_overview&amp;period=..&amp;url=..
/// runs the same tool code (the add-on's tool layer, with the add-on's Optimizely page lookup) in the site, as the
/// seeded editor (WebEditors), and returns its text, for the test to compare with the dashboard API.
/// </summary>
[EPiServer.Framework.InitializableModule]
[EPiServer.Framework.ModuleDependency(typeof(EPiServer.Web.InitializationModule))]
public sealed class MarkToolsEndpointSetup : EPiServer.ServiceLocation.IConfigurableModule
{
    public void ConfigureContainer(EPiServer.ServiceLocation.ServiceConfigurationContext context) =>
        context.Services.AddTransient<IStartupFilter, MarkToolsEndpoint>();

    public void Initialize(EPiServer.Framework.Initialization.InitializationEngine context) { }

    public void Uninitialize(EPiServer.Framework.Initialization.InitializationEngine context) { }
}

internal sealed class MarkToolsEndpoint(IConfiguration configuration) : IStartupFilter
{
    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        app.Map("/install-test/mark", branch => branch.Run(async context =>
        {
            var q = context.Request.Query;
            string? Arg(string name) => string.IsNullOrEmpty(q[name]) ? null : q[name].ToString();
            var editor = new ClaimsPrincipal(new ClaimsIdentity(
                [new Claim(ClaimTypes.Name, $"{configuration["INSTALL_TEST_USER"]}-editor"), new Claim(ClaimTypes.Role, "WebEditors")], "InstallTest"));
            context.RequestServices.GetRequiredService<IPrincipalAccessor>().Principal = editor;
            object? args = Arg("tool") switch
            {
                AssistantToolIds.PageInsights => new PageInsightsArgs(Arg("url"), null, Arg("period")),
                AssistantToolIds.SiteOverview => new SiteOverviewArgs(Arg("period")),
                AssistantToolIds.TopPages => new TopPagesArgs(null, Arg("period")),
                AssistantToolIds.TrafficSources => new TrafficSourcesArgs(Arg("url"), Arg("period")),
                _ => null,
            };
            var text = await context.RequestServices.GetRequiredService<AssistantToolRunner>()
                .RunAsync(Arg("tool") ?? "", args, AssistantToolContext.None, context.RequestAborted);
            context.Response.ContentType = "text/plain; charset=utf-8";
            await context.Response.WriteAsync(text);
        }));
        next(app);
    };
}
