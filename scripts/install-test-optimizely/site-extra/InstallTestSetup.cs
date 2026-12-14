using EPiServer;
using EPiServer.Cms.UI.AspNetIdentity;
using EPiServer.Core;
using EPiServer.Data;
using EPiServer.DataAbstraction;
using EPiServer.DataAccess;
using EPiServer.DataAnnotations;
using EPiServer.Framework;
using EPiServer.Framework.Initialization;
using EPiServer.Security;
using EPiServer.ServiceLocation;
using EPiServer.Web;
using Microsoft.AspNetCore.Identity;

namespace InstallTest;

/// <summary>
/// Install test scaffolding (US-1238), not package setup: lets the CMS create its schema in the
/// empty SQL Server database, and seeds an administrator and an editor from INSTALL_TEST_USER / INSTALL_TEST_PASSWORD
/// so the test can log in (the template's /Util/Register only answers local requests).
/// Also seeds two pages (US-1350): "ci-open", which everyone may read and which is the site's
/// start page, and "ci-restricted", which only WebAdmins may read. GET /install-test/pages returns
/// their content IDs once they exist.
/// </summary>
[InitializableModule]
[ModuleDependency(typeof(EPiServer.Web.InitializationModule))]
public sealed class InstallTestSetup : IConfigurableModule
{
    public void ConfigureContainer(ServiceConfigurationContext context)
    {
        context.Services.Configure<DataAccessOptions>(o => { o.CreateDatabaseSchema = true; o.UpdateDatabaseSchema = true; });
        context.Services.AddHostedService<SeedEditor>();
        context.Services.AddTransient<IStartupFilter, SeededPagesEndpoint>();
    }

    public void Initialize(InitializationEngine context) { }

    public void Uninitialize(InitializationEngine context) { }
}

internal sealed class SeedEditor(IHostApplicationLifetime lifetime, IServiceScopeFactory scopes, IConfiguration configuration, ILogger<SeedEditor> logger) : IHostedService
{
    public Task StartAsync(CancellationToken cancellationToken)
    {
        // After startup: the CMS creates its schema while starting.
        lifetime.ApplicationStarted.Register(() => _ = SeedAsync());
        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    private async Task SeedAsync()
    {
        using var scope = scopes.CreateScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var roles = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
        var name = configuration["INSTALL_TEST_USER"]!;
        // The administrator: WebAdmins maps to CmsEditors and CmsAdmins in the template's appsettings.json.
        await SeedUserAsync(users, roles, name, "WebAdmins");
        // An ordinary editor (Epic 1309): may see the dashboard but not change the report settings.
        await SeedUserAsync(users, roles, $"{name}-editor", "WebEditors");
        try { SeedPages(scope.ServiceProvider); }
        catch (Exception ex) { logger.LogError(ex, "Install test: seeding the pages failed."); }
    }

    private void SeedPages(IServiceProvider services)
    {
        var repository = services.GetRequiredService<IContentRepository>();
        if (repository.GetChildren<InstallTestPage>(ContentReference.RootPage).Any())
            return;
        var open = Create(repository, "ci-open");
        var restricted = Create(repository, "ci-restricted");

        // Only WebAdmins may read "ci-restricted"; the editor (WebEditors) may not.
        var security = services.GetRequiredService<IContentSecurityRepository>();
        var acl = (IContentSecurityDescriptor)security.Get(restricted).CreateWritableClone();
        acl.IsInherited = false;
        acl.Clear();
        acl.AddEntry(new AccessControlEntry("WebAdmins", AccessLevel.FullAccess, SecurityEntityType.Role));
        security.Save(restricted, acl, SecuritySaveType.Replace);

        // A site, so pages have public URLs: "ci-open" is its start page, on any host.
        var sites = services.GetRequiredService<ISiteDefinitionRepository>();
        if (!sites.List().Any())
            sites.Save(new SiteDefinition
            {
                Name = "Install test",
                StartPage = open,
                SiteUrl = new Uri("http://localhost/"),
                Hosts = [new HostDefinition { Name = "*" }],
            });
        logger.LogInformation("Install test: pages seeded, open {Open}, restricted {Restricted}.", open.ID, restricted.ID);
    }

    private static ContentReference Create(IContentRepository repository, string name)
    {
        var page = repository.GetDefault<InstallTestPage>(ContentReference.RootPage);
        page.Name = name;
        return repository.Save(page, SaveAction.Publish, AccessLevel.NoAccess).ToReferenceWithoutVersion();
    }

    private async Task SeedUserAsync(UserManager<ApplicationUser> users, RoleManager<IdentityRole> roles, string name, string role)
    {
        if (await users.FindByNameAsync(name) is not null)
        {
            logger.LogInformation("Install test: {User} exists.", name);
            return;
        }
        if (!await roles.RoleExistsAsync(role))
            await roles.CreateAsync(new IdentityRole(role));
        var user = new ApplicationUser { UserName = name, Email = $"{name}@example.com", IsApproved = true };
        var result = await users.CreateAsync(user, configuration["INSTALL_TEST_PASSWORD"]!);
        if (result.Succeeded)
            result = await users.AddToRoleAsync(user, role);
        logger.LogInformation("Install test: {User} seeded in {Role}: {Result}", name, role,
            result.Succeeded ? "yes" : string.Join("; ", result.Errors.Select(e => e.Description)));
    }
}

[ContentType(GUID = "7d1f5b0e-3c52-4a8e-9a55-1c2f7b8e6a01", DisplayName = "Install test page")]
public class InstallTestPage : PageData { }

/// <summary>GET /install-test/pages: the seeded pages' content IDs, 404 until they exist.</summary>
internal sealed class SeededPagesEndpoint : IStartupFilter
{
    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        app.Map("/install-test/pages", branch => branch.Run(async context =>
        {
            var pages = context.RequestServices.GetRequiredService<IContentLoader>()
                .GetChildren<InstallTestPage>(ContentReference.RootPage, new LoaderOptions { LanguageLoaderOption.FallbackWithMaster() })
                .ToDictionary(p => p.Name, p => p.ContentLink.ID);
            if (pages.Count < 2)
            {
                context.Response.StatusCode = 404;
                return;
            }
            await context.Response.WriteAsJsonAsync(pages);
        }));
        next(app);
    };
}
