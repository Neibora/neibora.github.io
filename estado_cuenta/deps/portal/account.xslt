<?xml version="1.0" encoding="utf-8"?>
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns="http://www.w3.org/1999/xhtml" xmlns:session="http://panax.io/session" exclude-result-prefixes="session">
 <xsl:param name="session:user_login"/>
 <xsl:param name="session:status"/>
 <xsl:template name="portal-account" match="/account">
  <link rel="stylesheet" href="/estado_cuenta/deps/portal/account.css?v=261225_estado"/>
  <script src="/estado_cuenta/deps/portal/account.js?v=261225_estado"/>
  <details class="portal-account">
   <summary class="portal-account-summary" aria-label="Cuenta de usuario">
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3 14s-1 0-1-1 1-4 6-4 6 3 6 4-1 1-1 1H3zm5-6a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/></svg>
    <span class="portal-account-name"><xsl:choose><xsl:when test="$session:status='authorizing'">Autorizando…</xsl:when><xsl:when test="$session:status='authorized' and normalize-space($session:user_login) != '' and $session:user_login != 'guest'"><xsl:value-of select="$session:user_login"/></xsl:when><xsl:otherwise>Iniciar sesión</xsl:otherwise></xsl:choose></span>
    <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="m3 5 5 5 5-5z"/></svg>
   </summary>
   <div class="portal-account-dropdown">
    <xsl:choose>
     <xsl:when test="$session:status='authorizing'"><span role="status">Autorizando…</span></xsl:when>
     <xsl:when test="$session:status='authorized' and normalize-space($session:user_login) != '' and $session:user_login != 'guest'"><button type="button" data-portal-logout="true" onclick="this.closest(&quot;details&quot;).open=false; xover.session.logout()">Cerrar sesión</button></xsl:when>
     <xsl:otherwise><button type="button" data-portal-login="true" onclick="openPortalLogin(this)">Iniciar sesión</button></xsl:otherwise>
    </xsl:choose>
   </div>
  </details>
 </xsl:template>
</xsl:stylesheet>
