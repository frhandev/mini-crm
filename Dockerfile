
# Stage 1: Build the React frontend
FROM node:24-bookworm-slim AS frontend-build

WORKDIR /src/frontend

COPY frontend/package.json frontend/package-lock.json ./

RUN npm ci

COPY frontend/ ./

RUN npm run build


# Stage 2: Restore and publish the ASP.NET Core backend
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS backend-build

WORKDIR /src

COPY backend/ ./backend/

RUN dotnet restore backend/MiniCrm.slnx

RUN dotnet publish backend/MiniCrm.Api/MiniCrm.Api.csproj \
    --configuration Release \
    --output /app/publish \
    --no-restore \
    /p:UseAppHost=false


# Stage 3: Production runtime
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime

WORKDIR /app

ENV ASPNETCORE_ENVIRONMENT=Production
ENV ASPNETCORE_HTTP_PORTS=8080

EXPOSE 8080
EXPOSE 8443

COPY --from=backend-build /app/publish ./

COPY --from=frontend-build /src/frontend/dist ./wwwroot/

RUN mkdir -p /app/keys \
    && chown $APP_UID:$APP_UID /app/keys \
    && chmod 700 /app/keys

USER $APP_UID

ENTRYPOINT ["dotnet", "MiniCrm.Api.dll"]
