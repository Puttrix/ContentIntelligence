using EPiServer.Cms.UI.AspNetIdentity;
using EPiServer.Data;
using EPiServer.Framework;
using EPiServer.Framework.Initialization;
using EPiServer.ServiceLocation;
using Microsoft.AspNetCore.Identity;

namespace InstallTest;

/// <summary>
/// Install test scaffolding (US-1238), not package setup: lets the CMS create its schema in the
/// empty SQL Server database, and seeds an editor from INSTALL_TEST_USER / INSTALL_TEST_PASSWORD
/// so the test can log in (the template's /Util/Register only answers local requests).
/// </summary>
[InitializableModule]
[ModuleDependency(typeof(EPiServer.Web.InitializationModule))]
public sealed class InstallTestSetup : IConfigurableModule
{
    public void ConfigureContainer(ServiceConfigurationContext context)
    {
        context.Services.Configure<DataAccessOptions>(o => { o.CreateDatabaseSchema = true; o.UpdateDatabaseSchema = true; });
        context.Services.AddHostedService<SeedEditor>();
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
        if (await users.FindByNameAsync(name) is not null)
        {
            logger.LogInformation("Install test: editor exists.");
            return;
        }
        // WebAdmins maps to CmsEditors (the CmsEdit policy) in the template's appsettings.json.
        if (!await roles.RoleExistsAsync("WebAdmins"))
            await roles.CreateAsync(new IdentityRole("WebAdmins"));
        var user = new ApplicationUser { UserName = name, Email = $"{name}@example.com", IsApproved = true };
        var result = await users.CreateAsync(user, configuration["INSTALL_TEST_PASSWORD"]!);
        if (result.Succeeded)
            result = await users.AddToRoleAsync(user, "WebAdmins");
        logger.LogInformation("Install test: editor seeded: {Result}", result.Succeeded ? "yes" : string.Join("; ", result.Errors.Select(e => e.Description)));
    }
}
