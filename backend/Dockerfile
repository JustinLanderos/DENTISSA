# ---- compilar ----
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY backend.csproj ./
RUN dotnet restore
COPY . ./
RUN dotnet publish backend.csproj -c Release -o /app --no-restore

# ---- ejecutar ----
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
# Zona horaria de la clínica: las citas "de hoy" dependen de ella
RUN apt-get update && apt-get install -y --no-install-recommends tzdata && rm -rf /var/lib/apt/lists/*
ENV TZ=America/Mexico_City \
    ASPNETCORE_ENVIRONMENT=Production \
    DOTNET_gcServer=0
COPY --from=build /app ./
# Render define PORT; Program.cs lo toma. 8080 es el valor por defecto local.
ENV PORT=8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "backend.dll"]
