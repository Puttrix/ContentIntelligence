# An empty Umbraco site from Umbraco's own template, with only ContentIntelligence.Umbraco added
# (US-1222). No code changes: the package must register itself. SQLite, unattended install.
# The .NET SDK the Umbraco major needs: 10.0 for Umbraco 17 and 18, 11.0 for 19 (US-1228).
ARG DOTNET_VERSION=10.0
FROM mcr.microsoft.com/dotnet/sdk:${DOTNET_VERSION}
ARG UMBRACO_VERSION=17.8.0
ARG PACKAGE_VERSION=0.1.0-local
# More packages as id:version pairs, e.g. Umbraco.AI for the Umbraco AI add-on's test (US-1365).
ARG EXTRA_PACKAGES=""
RUN dotnet new install Umbraco.Templates::${UMBRACO_VERSION}
WORKDIR /site
RUN dotnet new umbraco -n InstallTest -o . --development-database-type SQLite \
      --friendly-name "Install Test" --email admin@example.com --password "InstallTest-1234"
COPY pkgs/ /pkgs/
# Extra files for the site, empty for the install test; the listing screenshots add sample content.
COPY site-extra/ ./
# The freshly packed package from a local folder, everything else from nuget.org, as a site would.
RUN dotnet nuget add source /pkgs --name local-content-intelligence \
    && dotnet add package ContentIntelligence.Umbraco --version $PACKAGE_VERSION \
    && grep -q ContentIntelligence.Umbraco InstallTest.csproj \
    && for p in $EXTRA_PACKAGES; do dotnet add package "${p%%:*}" --version "${p#*:}" || exit 1; done \
    && dotnet publish -c Release -o /app --nologo -v q
WORKDIR /app
# HTTPS with a development certificate: Umbraco's login (OpenIddict) refuses plain http, and the
# site must stay as the template made it, so no code switches that off.
RUN dotnet dev-certs https
ENV ASPNETCORE_ENVIRONMENT=Development ASPNETCORE_URLS=https://0.0.0.0:8090
EXPOSE 8090
CMD ["dotnet", "InstallTest.dll"]
