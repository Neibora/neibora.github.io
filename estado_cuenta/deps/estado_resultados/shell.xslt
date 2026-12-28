<?xml version="1.0" encoding="utf-8"?>
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns="http://www.w3.org/1999/xhtml" xmlns:shell="http://panax.io/shell" exclude-result-prefixes="shell">
 <xsl:import href="/estado_cuenta/deps/portal/shell.xslt"/>
 <xsl:param name="shell:title">Estado de resultados</xsl:param>
 <xsl:param name="shell:controls" select="false()"/>
 <xsl:attribute-set name="shell:root"><xsl:attribute name="class">wrapper sitemap_collapsed resultados-shell</xsl:attribute></xsl:attribute-set>
 <xsl:template match="estado-resultados" mode="shell:menu"><span xo-source="#menu" xo-stylesheet="/estado_cuenta/deps/estado_resultados/menu.xslt" xo-scope="/*"/></xsl:template>
</xsl:stylesheet>
