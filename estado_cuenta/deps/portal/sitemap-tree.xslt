<?xml version="1.0" encoding="utf-8"?>
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns="http://www.w3.org/1999/xhtml" xmlns:sitemap="http://panax.io/sitemap" exclude-result-prefixes="sitemap">
 <xsl:import href="/estado_cuenta/deps/widgets/sitemap.xslt"/>
 <xsl:include href="/estado_cuenta/deps/portal/available.xslt"/>
 <xsl:template match="portal" mode="sitemap:widget">
  <xsl:if test="$guestMap"><li class="sidebar-item"><a class="sidebar-link" href="/loteador/">Loteador</a></li></xsl:if>
  <xsl:if test="not($moduleCount)"><li class="sidebar-item"><a class="sidebar-link" href="/">Volver al inicio</a></li></xsl:if>
  <xsl:apply-templates select="categorias/categoria[@id != 'todos'][@id = $availableModules/@categoria]" mode="sitemap:widget"/>
  <xsl:apply-templates select="$availableModules[@categoria = 'todos' or not(@categoria = /portal/categorias/categoria/@id)]" mode="sitemap:widget"/>
 </xsl:template>
 <xsl:template match="categoria" mode="sitemap:widget">
  <li class="sidebar-item menu">
   <details open="open"><summary class="sidebar-link"><xsl:value-of select="@nombre"/></summary>
    <ul class="sidebar-dropdown list-unstyled"><xsl:apply-templates select="$availableModules[@categoria = current()/@id]" mode="sitemap:widget"/></ul>
   </details>
  </li>
 </xsl:template>
 <xsl:template match="modulo" mode="sitemap:widget">
  <li class="sidebar-item"><a class="sidebar-link" xsl:use-attribute-sets="module-link" title="{@descripcion}"><xsl:value-of select="@titulo"/></a></li>
 </xsl:template>
</xsl:stylesheet>