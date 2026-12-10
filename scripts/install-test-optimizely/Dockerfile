# An empty Optimizely CMS site from Optimizely's own template (epi-cms-empty), with only
# ContentIntelligence.Optimizely added (US-1238). No package code in the site: the package must
# register itself and map its own routes. The template's Startup has no MapControllers().
FROM mcr.microsoft.com/dotnet/sdk:10.0
ARG CMS_VERSION=13.5.0
ARG PACKAGE_VERSION=0.1.0-local
RUN dotnet new install EPiServer.Templates --nuget-source https://nuget.optimizely.com/v3/index.json
WORKDIR /site
RUN dotnet new epi-cms-empty -n InstallTest -o .
COPY pkgs/ /pkgs/
# Test scaffolding, not package setup: schema creation on the empty SQL Server database and a
# seeded editor, so the test can log in (site-extra/InstallTestSetup.cs).
COPY site-extra/ ./
# The CMS version under test (the template may pin another), the freshly packed package from a local
# folder, everything else from nuget.org and Optimizely's feed (the template's nuget.config), as a site would.
RUN dotnet add package EPiServer.CMS --version $CMS_VERSION \
    && dotnet add package EPiServer.Cms.UI.AspNetIdentity --version $CMS_VERSION \
    && dotnet nuget add source /pkgs --name local-content-intelligence \
    && dotnet add package ContentIntelligence.Optimizely --version $PACKAGE_VERSION \
    && grep -q ContentIntelligence.Optimizely InstallTest.csproj \
    && ! grep -q "ContentIntelligence\|MapControllers" Startup.cs \
    && dotnet publish -c Release -o /app --nologo -v q
WORKDIR /app
ENV ASPNETCORE_ENVIRONMENT=Development ASPNETCORE_URLS=http://0.0.0.0:8090
EXPOSE 8090
CMD ["dotnet", "InstallTest.dll"]
