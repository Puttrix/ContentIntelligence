using System.Security.Claims;
using EPiServer.Security;

namespace ContentIntelligence.Cms.Optimizely.Mark.Tests;

/// <summary>
/// The CMS's virtual roles as a CMS 13 site with Opti ID has them (US-1374 fix), built from EPiServer's own
/// <see cref="MappedRole"/> and <see cref="EveryoneRole"/>:
/// <list type="bullet">
/// <item>EPiServer.Cms.AspNetCore maps CmsAdmins from WebAdmins and Administrators, and CmsEditors from WebEditors;</item>
/// <item>EPiServer.OptimizelyIdentity (MapVirtualRoles) adds CmsEditors from "Content Editors", CmsAdmins from
/// "Content Admins" and CommerceAdmins from "Commerce Admins".</item>
/// </list>
/// The edit policy's roles are CmsPolicyOptions' defaults. Only the repository's storage is a stand-in (EPiServer's is
/// internal); whether a principal is in a role is EPiServer's code.
/// </summary>
internal static class CmsVirtualRoles
{
    public static readonly string[] EditRoles = ["CmsEditors", "CmsAdmins"];

    public static IVirtualRoleRepository Repository()
    {
        var repository = new Roles();
        Map(repository, "CmsAdmins", "WebAdmins", "Administrators", "Content Admins");
        Map(repository, "CmsEditors", "WebEditors", "Content Editors");
        Map(repository, "CommerceAdmins", "Commerce Admins");
        var everyone = new EveryoneRole();
        everyone.Initialize("Everyone", new System.Collections.Specialized.NameValueCollection());
        repository.Register("Everyone", everyone);
        repository.Register("NeedsContext", new NeedsContextRole());
        return repository;
    }

    private static void Map(Roles repository, string name, params string[] roles)
    {
        var options = new MappedRoleOptions { ShouldMatchAll = false };
        foreach (var role in roles)
            options.MappedRoles.Add(role);
        var mapped = new MappedRole(repository);
        mapped.Initialize(name, options);
        repository.Register(name, mapped);
    }

    /// <summary>Like Creator: can't be judged without a context, and throws without one.</summary>
    private sealed class NeedsContextRole : VirtualRoleProviderBase
    {
        public override bool IsInVirtualRole(System.Security.Principal.IPrincipal principal, object context) =>
            context is null ? throw new ArgumentNullException(nameof(context)) : true;
    }

    private sealed class Roles : IVirtualRoleRepository
    {
        private readonly Dictionary<string, VirtualRoleProviderBase> roles = new(StringComparer.OrdinalIgnoreCase);

        public IEnumerable<string> GetAllRoles() => roles.Keys.ToList();
        public IEnumerable<string> GetRoleNamesByType(Type type) => roles.Where(r => type.IsInstanceOfType(r.Value)).Select(r => r.Key).ToList();
        public bool TryGetRole(string role, out VirtualRoleProviderBase virtualRole) => roles.TryGetValue(role, out virtualRole!);
        public IEnumerable<string> SearchRoles(string query) => roles.Keys.Where(k => k.Contains(query, StringComparison.OrdinalIgnoreCase)).ToList();
        public void Register(string name, Type virtualRoleProviderType, bool replicateChanges) => throw new NotSupportedException();
        public void Register(string name, VirtualRoleProviderBase provider) => roles[name] = provider;
        public void Unregister(string name, bool replicateChanges) => roles.Remove(name);
    }
}

/// <summary>US-1374 fix: the virtual roles a Mark caller's Opti ID roles give them.</summary>
public class MarkVirtualRolesTests
{
    private static ClaimsPrincipal With(params string[] roles) =>
        MarkCaller.WithVirtualRoles(MarkHttpTests.StandInOptiId.OptiIdPrincipal("user-1", roles), CmsVirtualRoles.Repository());

    [Theory]
    [InlineData("Content Editors", "CmsEditors")]
    [InlineData("Content Admins", "CmsAdmins")]
    [InlineData("WebEditors", "CmsEditors")]
    [InlineData("WebAdmins", "CmsAdmins")]
    public void An_opti_id_or_cms_role_gives_its_cms_virtual_role(string role, string cmsRole)
    {
        var user = With(role);

        Assert.True(user.IsInRole(cmsRole));
        Assert.True(user.IsInRole(role), "the original roles stay");
        Assert.Equal("user-1", user.FindFirstValue(ClaimTypes.NameIdentifier));
    }

    [Theory]
    [InlineData]
    [InlineData("Commerce Admins")]
    [InlineData("Marketing")]
    public void Without_a_content_role_there_is_no_cms_edit_role(params string[] roles)
    {
        var user = With(roles);

        Assert.False(user.IsInRole("CmsEditors"));
        Assert.False(user.IsInRole("CmsAdmins"));
    }

    [Fact]
    public void Content_editors_are_not_made_admins_and_a_role_needing_a_context_is_left_out()
    {
        var user = With("Content Editors");

        Assert.False(user.IsInRole("CmsAdmins"));
        Assert.False(user.IsInRole("NeedsContext"));
        Assert.True(user.IsInRole("Everyone"));
    }
}
