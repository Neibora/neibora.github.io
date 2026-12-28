<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0"
	xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
	xmlns="http://www.w3.org/1999/xhtml"
	xmlns:shell="http://panax.io/shell">
	<xsl:include href="/estado_cuenta/deps/widgets/shell.xslt"/>
	<xsl:template match="shell:shell" mode="shell:content">
        <div xo-source="#sitemap" xo-stylesheet="/estado_cuenta/deps/portal/portal.xslt"></div>
    </xsl:template>
    <!-- Los módulos que importan esta plantilla con su propio documento conservan el botón del shell. -->
	<xsl:param name="shell:fullscreen-button" select="not(/shell:shell)"/>
	<xsl:param name="shell:title">Centro de operaciones</xsl:param>

	<xsl:attribute-set name="shell:logo">
		<xsl:attribute name="src">../assets/img/logo.png</xsl:attribute>
		<xsl:attribute name="alt">Neibora</xsl:attribute>
	</xsl:attribute-set>

	<xsl:template mode="shell:sitemap" match="shell:shell">
		<aside id="sitemap" class="sidebar portal-sitemap" xo-source="#sitemap" xo-stylesheet="/estado_cuenta/deps/portal/sitemap.xslt" aria-label="Mapa del sitio">
			<ul class="sidebar-nav"/>
		</aside>
	</xsl:template>

	<!-- All pages inherit the document actions and the existing portal account. -->
	<xsl:template mode="shell:menu" match="*|@*">
		<span xo-source="#menu" data-menu-collapse="md" xo-stylesheet="/estado_cuenta/deps/portal/document-menu.xslt" xo-scope="/*"/>
	</xsl:template>

	<xsl:template mode="shell:nav-title" match="*">
		<header class="portal-shell-header">
			<style><![CDATA[
#shell { position: relative; --portal-header-height: 64px; }
#shell .portal-shell-header {
 position: absolute; top: 0; left: 0; right: 0;
 display: flex; align-items: center; justify-content: center;
 height: var(--portal-header-height); padding: 0 340px 0 116px !important; margin: 0 !important;
 background: #fff; border-bottom: 1px solid #dce7e3;
 box-shadow: 0 2px 12px rgba(0,72,63,.06); z-index: 1022; pointer-events: none;
}
#shell .portal-shell-header .portal-shell-brand {
 position: absolute; left: 58px; top: 8px;
 display: flex; align-items: center; pointer-events: auto;
}
#shell .portal-shell-header .portal-shell-brand img { display: block; width: auto; height: 48px; }
#shell .portal-shell-header h1 {
 position: static; margin: 0; min-width: 0; color: #004d40;
 font-family: 'Segoe UI', Inter, Arial, sans-serif;
 font-size: clamp(1.1rem, 2vw, 1.5rem) !important;
 font-weight: 600; line-height: 1.2; letter-spacing: normal;
 text-align: center; text-transform: none; overflow-wrap: anywhere;
}
#shell > .portal-sitemap { position: fixed; top: var(--portal-header-height); left: 0; width: 0; margin-top: 0; overflow-x: hidden; }
#shell.sitemap_collapsed > .portal-sitemap { visibility: hidden; }
#shell > nav.navbar { min-height: var(--portal-header-height); background: transparent; z-index: 1023; gap: 12px; }
#shell > nav.navbar:has(.portal-shell-header) {
 background: #fff; border-bottom: 1px solid #dce7e3; box-shadow: 0 2px 12px rgba(0,72,63,.06);
}
#shell > nav.navbar .navbar-collapse:has(.portal-shell-header) { position: static !important; }
#shell > nav.navbar .portal-shell-header {
 position: absolute !important; inset: 0; z-index: -1; width: 100%; background: transparent; border: 0; box-shadow: none;
}
#shell > nav.navbar #logo { display: none; }
#shell > nav.navbar .menu_toggle {
 flex: 0 0 28px; width: 28px; margin-right: 0 !important;
 cursor: pointer; color: #004d40; align-self: flex-start;
 padding: 0; border: 0; background: transparent; line-height: 40px; border-radius: 4px;
}
#shell > nav.navbar .menu_toggle:disabled {
 color: #929b98; cursor: not-allowed; opacity: .65;
}
#shell > nav.navbar .menu_toggle:focus-visible { outline: 2px solid #00796b; outline-offset: 2px; }
#shell > nav.navbar .navbar-collapse {
 display: flex !important; visibility: visible; justify-content: flex-end; min-width: 0; margin-left: auto;
}
#shell > nav.navbar .navbar-collapse > span {
 display: flex; align-items: center; position: static; min-height: 40px; max-width: 320px;
}
#shell > .sidebar {
 --margin-top-sitemap: var(--portal-header-height); --padding-top-sitemap: 16px; --margin-bottom: 0px;
 height: calc(100% - var(--portal-header-height));
 max-width: min(320px, 100vw); background: #004d40 !important;
 overflow-y: auto; color: #fff; font-family: 'Segoe UI', Inter, Arial, sans-serif;
 transition-property: width;
}
#shell > .sidebar :is(.sidebar-content, .sidebar-link, a.sidebar-link) { background: #004d40 !important; }
#shell > .sidebar :is(.sidebar-nav, .sidebar-dropdown) { list-style: none; margin: 0; padding: 0; }
#shell > .sidebar .sidebar-dropdown { padding-left: 16px; }
#shell > .sidebar li.sidebar-item { white-space: normal; }
/* The legacy tree draws connectors over flat links; indentation belongs to the list. */
#shell > .sidebar li.sidebar-item::before, #shell > .sidebar li.sidebar-item::after { content: none; display: none; }
#shell > .sidebar :is(a.sidebar-link, summary.sidebar-link) {
 display: block; margin: 4px 8px; padding: 12px 20px; min-height: 44px;
 color: #fff; font-size: 16px; font-weight: 400; line-height: 1.4;
 text-decoration: none; border: 0 !important; border-radius: 6px; overflow-wrap: anywhere;
}
#shell > .sidebar :is(a.sidebar-link, summary.sidebar-link):is(:hover, :focus-visible) {
 background: #00796b !important; color: #fff; outline: 2px solid #9bc4ba; outline-offset: -2px;
}
#shell > .sidebar summary.sidebar-link { cursor: pointer; }
#shell > .sidebar, #shell > .sidebar * { scrollbar-color: #4d998c #004d40; }
#shell > .sidebar *::-webkit-scrollbar-track { background: #004d40; }
#shell > .sidebar *::-webkit-scrollbar-thumb { background: #4d998c; border-color: #004d40; }
@media (max-width: 800px) {
 #shell { --portal-header-height: 112px; }
 #shell .portal-shell-header { padding: 64px 16px 12px !important; align-items: flex-end; }
 #shell > nav.navbar { align-items: flex-start; }
 #shell > nav.navbar .navbar-collapse { flex-grow: 0; max-width: calc(100% - 44px); }
 #shell > nav.navbar .navbar-collapse > span { max-width: 100%; }
}
@media print { #shell .portal-shell-header, #shell > nav.navbar, #shell > .sidebar { display: none; } }
]]></style>
			<a class="portal-shell-brand" href="/" title="Ir a la página principal">
				<img src="../assets/img/logo.png" alt="Neibora"/>
			</a>
			<h1><xsl:value-of select="$shell:title"/></h1>
		</header>
	</xsl:template>
  <!-- XOver necesita una sola raíz para insertar la vista con sus recursos. -->
  <xsl:template match="/" priority="-0.5">
    <div class="portal-view">
      <link rel="stylesheet" href="/estado_cuenta/deps/widgets/shell/main-fullscreen.css"/>
      <script src="/estado_cuenta/deps/widgets/shell/main-fullscreen.js" defer="defer"></script>
      <script src="/estado_cuenta/deps/widgets/shell/sidebar-availability.js"></script>
      <script src="/estado_cuenta/deps/widgets/shell/shell.js?v=261113"></script>
      <script src="/estado_cuenta/deps/widgets/shell/report-scroll.js?v=261223_1" defer="defer"></script>
      <xsl:apply-templates select="/*" mode="shell:widget"/>
    </div>
  </xsl:template>
</xsl:stylesheet>
