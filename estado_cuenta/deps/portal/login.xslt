<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
 xmlns:session="http://panax.io/session" xmlns:login="http://widgets.panaxbi.com/login" exclude-result-prefixes="login session">
 <xsl:import href="/estado_cuenta/deps/widgets/login.xslt"/>
 <xsl:param name="session:status" select="'unauthorized'"/>
 <xsl:param name="login:card" select="true()"/>
 <xsl:param name="login:card-logo" select="'/assets/img/logo.png'"/>
 <xsl:param name="login:card-logo-alt" select="'Neibora'"/>
 <xsl:param name="login:script-src" select="'../estado_cuenta/deps/widgets/login.js'"/>
</xsl:stylesheet>
