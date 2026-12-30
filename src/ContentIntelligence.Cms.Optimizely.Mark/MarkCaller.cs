using System.Security.Claims;
using EPiServer.Authorization;
using EPiServer.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.DependencyInjection;
using Optimizely.Cms.Opal.Core;
using Optimizely.Opal.Tools;

namespace ContentIntelligence.Cms.Optimizely.Mark;

/// <summary>Who called a tool: the editor, or why the call is refused (ADR-019).</summary>
public sealed record MarkCall(ClaimsPrincipal? User, object? Refusal);

/// <summary>
/// Signs a Mark tool call in as the editor (ADR-019, US-1371). Mark forwards the editor's Opti ID token; Optimizely's
/// own <see cref="IOptiIdTokenHelper"/> checks it (signature, issuer, expiry, access to this CMS instance) and
/// gives the user with their roles. A call without a valid token is refused the way Optimizely's CMS tools refuse
/// it (400, "Authorization failed"). The user must be a CMS editor, as for the dashboard and the Insights gadget
/// (<see cref="CmsPolicyNames.CmsEdit"/>), within their calls per minute (<see cref="MarkCallLimit"/>). The call then
/// runs as that user, so page lookups use their read access.
/// <para>
/// The token gives the user's Opti ID roles by name ("Content Editors", "Content Admins"). The CMS's edit roles are
/// virtual roles mapped from them (<c>CmsEditors</c>, <c>CmsAdmins</c>; EPiServer.OptimizelyIdentity maps them, as the CMS
/// maps WebEditors and WebAdmins). A signed-in editor gets those at sign-in; a principal from a token doesn't. So the
/// virtual roles the user is in are evaluated with the CMS's own <see cref="IVirtualRoleRepository"/>, as Optimizely's
/// CMS tools do for <c>CmsAdmins</c>, and added as role claims before the edit check and page lookups (US-1374 fix).
/// </para>
/// </summary>
/// <remarks>
/// The token check is looked up per call. It needs Optimizely's Opti ID package (EPiServer.OptimizelyIdentity); in a
/// site without it, resolving the check fails to load that assembly. Optimizely's own CMS tools answer HTTP 500 then;
/// these refuse with a message that says what's missing.
/// </remarks>
public sealed class MarkCaller(
    IServiceProvider services, IAuthorizationService authorization, IPrincipalAccessor principals, MarkCallLimit limit, IVirtualRoleRepository virtualRoles)
{
    public const string NotAnEditor =
        "No access: Content Intelligence's figures are for CMS editors. An administrator can give your user an editor role.";

    public const string NoOptiId =
        "This site doesn't sign editors in with Opti ID (Optimizely's EPiServer.OptimizelyIdentity isn't installed), so the tools can't check who is asking.";

    public async Task<MarkCall> SignInAsync(OpalToolContext context)
    {
        ClaimsPrincipal? user;
        string? error;
        try
        {
            (user, error) = await services.GetRequiredService<IOptiIdTokenHelper>().Authorize(context.AuthorizationData);
        }
        catch (Exception ex) when (IsMissingAssembly(ex))
        {
            return new MarkCall(null, OpalProblem.AuthorizationFailed(NoOptiId));
        }
        if (user is null)
            return new MarkCall(null, OpalProblem.AuthorizationFailed(error ?? "No valid Opti ID token."));
        user = WithVirtualRoles(user, virtualRoles);
        var editor = await authorization.AuthorizeAsync(user, null, CmsPolicyNames.CmsEdit);
        if (!editor.Succeeded)
            return new MarkCall(null, Answer(NotAnEditor));
        if (!limit.TryCall(UserKey(user), out var retryAfter))
            return new MarkCall(null, Answer(TooManyCalls(retryAfter)));
        principals.Principal = user;
        return new MarkCall(user, null);
    }

    /// <summary>The answer over the per-editor limit (US-1372): no figures, and when to ask again.</summary>
    public static string TooManyCalls(TimeSpan retryAfter)
    {
        var seconds = Math.Max(1, (int)Math.Ceiling(retryAfter.TotalSeconds));
        return "Too many questions in a short time: Content Intelligence answers a limited number of tool calls per editor "
            + $"each minute, to spare the analytics service. Try again in {seconds} second{(seconds == 1 ? "" : "s")}.";
    }

    /// <summary>Who to count a call against: the Opti ID user's id, else their name.</summary>
    internal static string UserKey(ClaimsPrincipal user) =>
        user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue("sub") ?? user.Identity?.Name ?? "";

    /// <summary>
    /// The user with the CMS virtual roles they're in added as role claims (e.g. <c>CmsEditors</c> for "Content Editors").
    /// Roles that need a context (such as Creator) or fail to evaluate are left out.
    /// </summary>
    internal static ClaimsPrincipal WithVirtualRoles(ClaimsPrincipal user, IVirtualRoleRepository virtualRoles)
    {
        var added = new List<Claim>();
        foreach (var name in virtualRoles.GetAllRoles())
        {
            if (user.IsInRole(name))
                continue;
            try
            {
                if (virtualRoles.TryGetRole(name, out var role) && role.SecurityEntityType == SecurityEntityType.Role
                    && role.IsInVirtualRole(user, null))
                    added.Add(new Claim(ClaimTypes.Role, name));
            }
            catch (Exception ex) when (ex is not OutOfMemoryException)
            {
                // A virtual role that can't be judged without a context: not granted.
            }
        }
        if (added.Count == 0)
            return user;
        var withRoles = new ClaimsPrincipal(user.Identities);
        withRoles.AddIdentity(new ClaimsIdentity(added, "ContentIntelligence.VirtualRoles", ClaimTypes.Name, ClaimTypes.Role));
        return withRoles;
    }

    /// <summary>A tool's answer as Mark receives it.</summary>
    public static object Answer(string text) => new { answer = text };

    private static bool IsMissingAssembly(Exception? ex)
    {
        for (; ex is not null; ex = ex.InnerException)
        {
            if (ex is FileNotFoundException or FileLoadException or TypeLoadException)
                return true;
        }
        return false;
    }
}
