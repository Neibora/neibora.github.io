<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns="http://www.w3.org/1999/xhtml"
xmlns:xo="http://panax.io/xover"
xmlns:session="http://panax.io/session"
xmlns:sitemap="http://panax.io/sitemap"
xmlns:shell="http://panax.io/shell"
xmlns:state="http://panax.io/state"
xmlns:source="http://panax.io/xover/binding/source"
xmlns:xlink="http://www.w3.org/1999/xlink"
>
	<xsl:param name="shell:fullscreen-button" select="true()"/>
	<xsl:param name="shell:navigation" select="true()"/>
	<xsl:param name="shell:controls" select="$shell:navigation"/>
	<xsl:param name="shell:settings" select="$shell:controls"/>
	<xsl:param name="shell:navigation-label" select="'Abrir navegación'"/>
	<xsl:param name="shell:navigation-unavailable-label" select="'Navegación no disponible'"/>
	<xsl:attribute-set name="shell:root">
		<xsl:attribute name="class">wrapper sitemap_collapsed</xsl:attribute>
	</xsl:attribute-set>

	<xsl:template match="/" priority="-1">
		<link rel="stylesheet" href="/estado_cuenta/deps/widgets/shell/main-fullscreen.css"/>
		<script src="/estado_cuenta/deps/widgets/shell/main-fullscreen.js" defer="defer"></script>
		<script src="sidebar-availability.js"/>
		<script src="shell.js?v=261113"/>
		<script src="/estado_cuenta/deps/widgets/shell/report-scroll.js?v=261223_1" defer="defer"></script>
		<xsl:apply-templates mode="shell:widget"/>
	</xsl:template>

	<xsl:template match="*|@*" mode="shell:widget">
		<xsl:param name="fullscreen-button" select="$shell:fullscreen-button"/>
		<section id="shell" xsl:use-attribute-sets="shell:root" xo-silence="@aria-* @data-bs-*">
			<link rel="stylesheet" href="/estado_cuenta/deps/widgets/shell/layout.css?v=261209_2"/>
			<style>
				<![CDATA[
			@media print {
				/* Apply to all elements or specific classes/elements */
				body, 
				.element-with-background {
					-webkit-print-color-adjust: exact; /* For WebKit-based browsers */
					print-color-adjust: exact;         /* Standard property */
				}
			}
			
			body:has(:scope > iframe) {
				height: 100vh;
			}

			iframe {
				display: block;
				border: none;
				min-height: 100%;
				max-height: 100%;
				width: 100%;
			}
			
			menu.settings .offcanvas-header h6 {
				margin-left: 1rem;
			}			
			]]>
			</style>
			<style>
				<![CDATA[
				@media screen {
					#shell > main { min-height: 0; overflow-y: auto; scrollbar-gutter: stable; }
					#shell > main:has(+ input.shell-scroll:not([hidden])) {
						scrollbar-width: none;
						box-sizing: border-box;
						width: calc(100% - 15px);
					}
					#shell > input.shell-scroll:not([hidden]) {
						appearance: none;
						position: absolute;
						right: 0;
						writing-mode: vertical-lr;
						direction: ltr;
						width: 15px;
						margin: 0;
						padding: 0;
						background: var(--shell-scroll-track, #f0f2f4);
						cursor: pointer;
						touch-action: none;
					}
					#shell > input.shell-scroll::-webkit-slider-thumb {
						appearance: none;
						width: 10px;
						height: var(--thumb-size);
						background: var(--shell-scroll-thumb, #79858b);
						border-radius: 1rem;
					}
					#shell > input.shell-scroll::-moz-range-thumb {
						width: 10px;
						height: var(--thumb-size);
						background: var(--shell-scroll-thumb, #79858b);
						border: 0;
						border-radius: 1rem;
					}
				}
				@media print { #shell > input.shell-scroll { display: none; } }

				#shell > nav.navbar .navbar-collapse { min-width: 0; }
				#shell > nav.navbar .navbar-collapse > header {
					position: static;
					flex: 1 1 0;
					min-width: 0;
					width: auto;
					margin: 0 !important;
					padding: 0 1rem !important;
					container-type: inline-size;
				}
				#shell > nav.navbar .navbar-collapse > header h1 {
					position: static;
					margin: 0;
					color: var(--color-title-header, inherit);
					font-size: var(--shell-title-size, clamp(1rem, 5.8cqi, 2rem)) !important;
					line-height: 1.15;
					text-align: center;
					text-wrap: balance;
					overflow-wrap: anywhere;
				}
				#shell > nav.navbar .navbar-collapse > header + .search:empty { display: none; }
				@media (max-width: 68rem) {
					#shell > nav.navbar #dropdownMenuLink:has(svg) { font-size: 0; }
					#shell > nav.navbar #dropdownMenuLink:has(svg)::after { font-size: 1rem; }
				}
				@media (max-width: 42rem) {
					#shell > nav.navbar { padding-inline: .5rem !important; }
					#shell > nav.navbar .navbar-collapse { flex-wrap: wrap; }
					#shell > nav.navbar .navbar-collapse > header { order: 1; flex-basis: 100%; padding: .5rem 0 0 !important; }
					#shell > nav.navbar .navbar-collapse > :first-child img { max-width: 16vw; object-fit: contain; }
					#shell > nav.navbar .navbar-nav .btn { padding-inline: .4rem; }
				}
				
				#shell > footer {
					border-top: 2px solid silver !important;
					/*position: fixed;*/
					bottom: 0;
					min-height: var(--footer-height);
					background-color: var(--bg-white) !important;
					width: 100%;
          transition: 0.5s;
					overflow: hidden;
				}
				
				#shell > nav.navbar button.menu_toggle {
					background: transparent;
					border: 0;
					padding: 0;
				}
				#shell > nav.navbar button.menu_toggle:disabled {
					color: var(--shell-navigation-disabled-color, currentColor);
					cursor: not-allowed;
					opacity: .65;
				}
                nav.navbar .menu_toggle {
					color: silver; 
					cursor:wait;
				}

				#shell > nav.navbar .navbar-collapse > :last-child {
					margin-left: auto;
				}

				#shell > nav.navbar [xo-source="#menu"] {
					display: flex;
					align-items: center;
					margin-left: auto;
				}

				#shell > nav.navbar [xo-source="#menu"] > * {
					margin-left: auto;
				}

				#shell > nav.navbar .ml-auto {
					margin-left: auto !important;
				}
				
				#shell > * {
					z-index: 1020;
				}
				
				#shell > nav, #settings, #shell > .settings {
					z-index: 1021;
				}
				
				#shell > main {
					z-index: 1019;
				}
				
				[x\:publishsource="Excel"] table thead td {
					position:relative;
        }
        
        .page-menu {
					min-height: max-content;
        }
				
				nav .logo { max-height: 40px; }
				]]>
			</style>
			<nav class="navbar navbar-expand navbar-light" style="padding:.6rem 1.25rem;">
				<xsl:if test="$shell:navigation"><button type="button" class="menu_toggle" disabled="disabled" aria-disabled="true" aria-label="{$shell:navigation-label}" aria-controls="sitemap" aria-expanded="false" data-unavailable-label="{$shell:navigation-unavailable-label}" title="{$shell:navigation-unavailable-label}" style="font-size:30px; margin-right: .5rem;" onclick="toggleSidebar()">
					&#9776;
				</button></xsl:if>
				<div class="navbar-collapse collapse">
					<div>
						<!--Logo-->
						<a href="/" title="Ir a la página principal">
							<img id="logo" class="logo" src="assets/logo.png" xo:use-attribute-sets="shell:logo"/>
						</a>
					</div>
					<xsl:apply-templates mode="shell:nav-title" select="."/>
					<div class="anteanter_section search"></div>
					<xsl:if test="$shell:navigation"><xsl:apply-templates select="." mode="shell:menu"/></xsl:if>
				</div>
				<xsl:if test="$fullscreen-button">
				<button type="button" data-shell-fullscreen="" aria-label="Pantalla completa" title="Pantalla completa" aria-description="Sal con Esc o Atrás en el navegador.">
					<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/></svg>
				</button>
				</xsl:if>
			</nav>
			<xsl:apply-templates select="." mode="shell:page-menu"/>
			<main>
				<xsl:apply-templates select="." mode="shell:content"/>
			</main>
			<input class="shell-scroll" type="range" min="0" value="0" hidden="hidden" aria-label="Desplazamiento vertical del reporte"/>
			<xsl:if test="$shell:controls">
			<footer class="d-flex flex-wrap justify-content-between align-items-center py-2 px-3 trash-zone">
				<xsl:apply-templates select="." mode="shell:page-controls"/>
			</footer>
			</xsl:if>
			<xsl:if test="$shell:navigation">
			<xsl:apply-templates select="." mode="shell:sitemap"/>
			</xsl:if>
			<xsl:if test="$shell:settings">
			<div class="settings" xo-source="#settings" xo-stylesheet="../settings.xslt"/>
			</xsl:if>
		</section>
	</xsl:template>

	<xsl:template match="*|@*" mode="shell:page-controls">
		<div id="page_controls" xo-source="active" xo-stylesheet="../page_controls.xslt" class="col-md-8 d-flex align-items-center">
		</div>
		<ul id="shell_buttons" class="nav col-md-4 justify-content-end list-unstyled d-flex" xo-source="active" xo-stylesheet="../shell_buttons.xslt">
		</ul>
	</xsl:template>

	<xsl:template mode="shell:menu" match="*|@*"><span xo-source="#menu"/></xsl:template>
	<xsl:template mode="shell:content" match="*|@*"/>
	<xsl:template mode="shell:page-menu" match="*|@*">
		<span class="page-menu" xo-source="active" xo-stylesheet="../page_navbar.xslt"/>
	</xsl:template>

	<xsl:template mode="shell:nav-search" match="*">
		<div class="anteanter_section search">
			<section class="section_nav navbar-form navbar-left hpadding0 hmargecontenidozul" method="GET" id="frmBuscador">
				<div id="sitemap_horizontal" xo-source="#sitemap" xo-stylesheet="../sitemap_horizontal.xslt"/>
			</section>
		</div>
	</xsl:template>

	<xsl:template mode="shell:nav-title" match="*">
		<header>
			<h1 xo-source="#sitemap" xo-stylesheet="../title.xslt"></h1>
		</header>
	</xsl:template>

	<xsl:template match="*" mode="shell:sitemap">
		<aside class="sidebar" xo-source="#sitemap" xo-stylesheet="../sitemap.xslt" id="sitemap"/>
	</xsl:template>
</xsl:stylesheet>
