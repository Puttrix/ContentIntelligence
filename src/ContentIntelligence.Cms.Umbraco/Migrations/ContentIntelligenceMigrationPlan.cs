using Microsoft.Extensions.Logging;
using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Packaging;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Infrastructure.Migrations;

namespace ContentIntelligence.Cms.Umbraco.Migrations;

/// <summary>
/// The package's migrations (US-1308). Umbraco discovers the plan and runs each step once per site,
/// at startup (unattended package migrations are on by default).
/// </summary>
public sealed class ContentIntelligenceMigrationPlan : PackageMigrationPlan
{
    public ContentIntelligenceMigrationPlan() : base("ContentIntelligence.Umbraco")
    {
    }

    protected override void DefinePlan() =>
        To<GrantSectionToAdministrators>(new Guid("3f6f4c8e-2b1d-4a57-9c3e-8d1e5b0a7c21"));
}

/// <summary>
/// A new backoffice section is hidden until a user group is given access to it, administrators
/// included. This grants the Content Intelligence section to the Administrators group once, so it
/// shows right after install; other groups are given it under Users &gt; User groups. Runs once,
/// so an administrator who later removes the section keeps it removed.
/// </summary>
public sealed class GrantSectionToAdministrators(
    IMigrationContext context,
    IUserGroupService userGroupService,
    ILogger<GrantSectionToAdministrators> logger) : AsyncMigrationBase(context)
{
    public const string SectionAlias = "ContentIntelligence.Section";

    protected override async Task MigrateAsync()
    {
        var admins = await userGroupService.GetAsync(Constants.Security.AdminGroupAlias);
        if (admins is null)
        {
            logger.LogWarning("Content Intelligence: no Administrators user group; give a user group the Content Intelligence section under Users > User groups.");
            return;
        }

        if (admins.AllowedSections.Contains(SectionAlias))
        {
            return;
        }

        admins.AddAllowedSection(SectionAlias);
        var result = await userGroupService.UpdateAsync(admins, Constants.Security.SuperUserKey);
        if (!result.Success)
        {
            logger.LogWarning("Content Intelligence: could not give the Administrators group the Content Intelligence section ({Status}); add it under Users > User groups.", result.Status);
        }
    }
}
