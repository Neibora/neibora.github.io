<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0"
    xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
    xmlns="http://www.w3.org/1999/xhtml"
    xmlns:shell="http://panax.io/shell" exclude-result-prefixes="shell">
  <xsl:import href="/widgets/shell.xslt"/>
  <xsl:include href="/portal/sitemap-accesos.xslt"/>
  <xsl:output method="html" encoding="UTF-8" omit-xml-declaration="yes"/>
  <xsl:template match="/">
    <html lang="es">
      <head>
        <meta charset="utf-8"/>
        <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"/>
        <title><xsl:value-of select="ChecklistAccesos/@titulo"/> · Neibora</title>
        <link rel="stylesheet" href="/accesos/main-fullscreen.css"/>
        <link rel="stylesheet" href="/accesos/styles.css?v=caseta-renovar-46"/>
        <script src="/accesos/main-fullscreen.js" defer="defer"></script>
        <script type="module" src="/accesos/app.js?v=caseta-renovar-46"></script>
        <meta name="theme-color" content="#155e53"/>
        <meta name="apple-mobile-web-app-title" content="Caseta"/>
        <meta name="apple-mobile-web-app-capable" content="yes"/>
        <link rel="manifest" href="/accesos/manifest.json"/>
        <link rel="icon" href="/accesos/caseta-192.png"/>
        <link rel="apple-touch-icon" href="/accesos/caseta-180.png"/>
        <script type="module" src="/accesos/pwa.js"></script>
      </head>
      <body><xsl:apply-templates select="ChecklistAccesos" mode="shell:widget"/></body>
    </html>
  </xsl:template>
  <xsl:template match="ChecklistAccesos" mode="shell:nav-title">
    <header class="caseta-title">
      <h1 tabindex="-1"><xsl:value-of select="@titulo"/></h1>
      <span class="prototype" role="status">Demo · Datos ficticios</span>
    </header>
  </xsl:template>
  <xsl:template match="ChecklistAccesos" mode="shell:menu"/>
  <xsl:template match="ChecklistAccesos" mode="shell:page-menu"/>
  <xsl:template match="ChecklistAccesos" mode="shell:content">
    <div id="app" tabindex="-1"><p role="status">Cargando cuestionario…</p></div>
  </xsl:template>
  <xsl:template match="ChecklistAccesos" mode="shell:sitemap">
    <aside id="sitemap" hidden="hidden" aria-label="Navegación">
      <nav aria-label="Mapa del sitio">
        <a class="portal-nav" href="/portal/">Centro de operaciones</a>
        <ul><xsl:call-template name="caseta-sitemap-entry"/></ul>
        <a class="btn" href="./verificar-sync.html">Sincronización</a>
        <button type="button" id="caseta-settings" class="btn">Configuración</button>
        <button type="button" id="install-caseta" class="btn primary" hidden="hidden">Instalar Caseta</button>
      </nav>
    </aside>
  </xsl:template>
</xsl:stylesheet>
