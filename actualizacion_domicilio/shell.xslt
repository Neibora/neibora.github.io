<?xml version="1.0" encoding="utf-8"?>
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns="http://www.w3.org/1999/xhtml" xmlns:shell="http://panax.io/shell" exclude-result-prefixes="shell">
  <xsl:import href="/estado_cuenta/deps/estado_resultados/shell.xslt"/>
  <xsl:param name="shell:title">Actualizar domicilio</xsl:param>
  <xsl:template match="shell:shell" mode="shell:menu">
    <span xo-source="#menu" xo-stylesheet="/estado_cuenta/deps/estado_resultados/menu.xslt" xo-scope="/*"/>
  </xsl:template>
  <xsl:template match="shell:shell" mode="shell:page-menu"/>
  <xsl:template match="shell:shell" mode="shell:content">
    <div id="home-content" xo-static="self::*"><div class="dc"><section id="mis-viviendas" aria-live="polite"><p data-inicial="1">Consultando domicilios…</p></section></div></div>
  </xsl:template>
</xsl:stylesheet>
