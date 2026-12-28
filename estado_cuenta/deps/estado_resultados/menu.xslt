<?xml version="1.0" encoding="utf-8"?>
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns="http://www.w3.org/1999/xhtml" xmlns:svg="http://www.w3.org/2000/svg" exclude-result-prefixes="svg">
 <xsl:import href="/estado_cuenta/deps/portal/account.xslt"/>
 <xsl:template match="/"><xsl:apply-templates select="menu"/></xsl:template>
 <xsl:template match="menu">
  <span class="resultados-menu-actions"><xsl:apply-templates select="*" mode="menu-content"/><xsl:call-template name="portal-account"/></span>
 </xsl:template>
 <xsl:template match="*" mode="menu-content">
  <xsl:element name="{local-name()}" namespace="http://www.w3.org/1999/xhtml">
   <xsl:copy-of select="@*"/><xsl:apply-templates select="node()" mode="menu-content"/>
  </xsl:element>
 </xsl:template>
 <xsl:template match="svg:*" mode="menu-content"><xsl:copy-of select="."/></xsl:template>
 <xsl:template match="text()" mode="menu-content"><xsl:value-of select="."/></xsl:template>
</xsl:stylesheet>