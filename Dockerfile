FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY *.slnx ./
COPY _nuget.config nuget.config

# Host
COPY src/Murmur.Api/*.csproj src/Murmur.Api/

# Common
COPY src/common/Murmur.Persistence/*.csproj src/common/Murmur.Persistence/

# Identity
COPY src/identity/Murmur.Identity.Api/*.csproj src/identity/Murmur.Identity.Api/
COPY src/identity/Murmur.Identity.Contracts/*.csproj src/identity/Murmur.Identity.Contracts/
COPY src/identity/Murmur.Identity.Core/*.csproj src/identity/Murmur.Identity.Core/

# Storage
COPY src/storage/Murmur.Storage.Api/*.csproj src/storage/Murmur.Storage.Api/
COPY src/storage/Murmur.Storage.Contracts/*.csproj src/storage/Murmur.Storage.Contracts/
COPY src/storage/Murmur.Storage.Core/*.csproj src/storage/Murmur.Storage.Core/

# Audio
COPY src/audio/Murmur.Audio.Api/*.csproj src/audio/Murmur.Audio.Api/
COPY src/audio/Murmur.Audio.Contracts/*.csproj src/audio/Murmur.Audio.Contracts/
COPY src/audio/Murmur.Audio.Core/*.csproj src/audio/Murmur.Audio.Core/

# Mcp
COPY src/mcp/Murmur.Mcp.Api/*.csproj src/mcp/Murmur.Mcp.Api/
COPY src/mcp/Murmur.Mcp.Contracts/*.csproj src/mcp/Murmur.Mcp.Contracts/
COPY src/mcp/Murmur.Mcp.Core/*.csproj src/mcp/Murmur.Mcp.Core/

ENV DOTNET_SYSTEM_NET_HTTP_USESOCKETSHTTPHANDLER=0
ENV NUGET_HTTP_TIMEOUT=300
RUN dotnet restore src/Murmur.Api/Murmur.Api.csproj \
    --disable-parallel --verbosity minimal \
    || (sleep 30 && dotnet restore src/Murmur.Api/Murmur.Api.csproj --disable-parallel --verbosity minimal)

COPY src/ src/

RUN dotnet publish src/Murmur.Api/Murmur.Api.csproj \
    -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
EXPOSE 8080
ENV DOTNET_ROLL_FORWARD=LatestMajor
COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "Murmur.Api.dll"]
