<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns="http://www.w3.org/1999/xhtml">
<xsl:import href="/estado_cuenta/deps/portal/account.xslt"/>
<xsl:output method="html" encoding="utf-8"/>
<xsl:template match="/Domicilios">
<div id="directorio-domicilios" class="entrada-domicilio"><style>
body{margin:0;background:#f4f8f7;font:16px/1.5 Inter,system-ui;color:#17332f}
.dh{background:white;border-bottom:1px solid #dbe6e3}
.dh > div,.dc{max-width:960px;margin:auto;padding:16px 22px}
.dh > div,.dlink{display:flex;align-items:center;gap:14px}
.dh img{width:40px}.dh a{margin-left:auto;color:#075f55}
.dc h1{letter-spacing:-.035em;font-size:clamp(28px,4vw,36px);margin:32px 0 4px}
.dc p{margin:0 0 20px;color:#526964}
.dbox,.dlink{background:white;padding:22px;border-radius:16px;border:1px solid #dbe6e3;margin:14px 0}
.dlink{color:#075f55;text-decoration:none;justify-content:space-between}.dlink:hover{border-color:#075f55}
.dcta{display:inline-block;background:#075f55;color:white;padding:11px 18px;border-radius:9px;text-decoration:none;font-weight:600}
.selector-domicilios{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr));gap:10px}
.selector-domicilios .dlink{margin:0;padding:14px 16px;overflow-wrap:anywhere;min-width:0}
.selector-domicilios .dlink::after{content:'→'}
.selector-domicilios .dlink small{color:#526964;display:block}
.selector-domicilios [hidden]{display:none}
.busca-vivienda{width:100%;margin-bottom:16px;border:1px solid #b9cfc9;border-radius:10px;padding:12px 14px;font:inherit}
.dc:has(#domicilio-form){max-width:1160px;padding:0}
#solicitud-publica:not([hidden]){display:grid;gap:12px}#solicitud-publica input,#solicitud-publica select{display:block;box-sizing:border-box;width:100%;font:inherit;padding:9px;border-radius:8px;border:1px solid #b7c9c6}</style>
<div class="dc">
<xsl:choose>
 <xsl:when test="@entrada='publica'"><section id="mis-viviendas" aria-live="polite"><p data-inicial="1">Inicia sesión en el portal para consultar tus domicilios.</p></section></xsl:when>
 <xsl:otherwise><xsl:apply-templates select="." mode="lista"/></xsl:otherwise>
</xsl:choose>
</div></div>
</xsl:template>
<xsl:template match="Domicilios" mode="lista">
<div class="lista-viviendas">
<xsl:if test="@desde-plano or @seleccion or @grupo"><a class="dlink" href="/actualizacion_domicilio/#">Ver todos mis domicilios →</a></xsl:if>
<xsl:choose>
 <xsl:when test="(@seleccion or @grupo) and not(Domicilio)"><p>El domicilio solicitado no está disponible para tu cuenta.</p></xsl:when>
 <xsl:when test="@desde-plano and not(Domicilio)"><p>El lote seleccionado no está vinculado a tu cuenta. Puedes revisar tus domicilios o volver al plano.</p></xsl:when>
 <xsl:when test="not(Domicilio) and @total &gt; 0"><p>No hay domicilios en esta página.</p></xsl:when>
 <xsl:when test="not(Domicilio)"><p>Tu cuenta no tiene domicilios asociados. Puedes solicitar la asociación desde el loteador.</p></xsl:when>
 <xsl:when test="count(Domicilio)=1 and not(@total &gt; 1)"><xsl:apply-templates select="Domicilio" mode="detalle"/></xsl:when>
 <xsl:otherwise>
  <p>Selecciona una vivienda para actualizar sus datos. <strong><xsl:value-of select="count(Domicilio)"/> domicilios</strong></p>
  <xsl:if test="count(Domicilio) &gt; 8">
   <input type="search" class="busca-vivienda" placeholder="Buscar calle o número" aria-label="Buscar domicilio" autocomplete="off"/>
   <p role="status" id="sin-coincidencias" hidden="hidden">No hay coincidencias para esta búsqueda.</p>
  </xsl:if>
  <div class="selector-domicilios"><xsl:for-each select="Domicilio">
   <xsl:sort select="@calle"/><xsl:sort select="@numero" data-type="number"/>
   <xsl:variable name="key" select="(@uid | @UID | @uuid | @UUID)[string-length(.)=36 and not(translate(.,'0123456789abcdefABCDEF-',''))][1]"/>
   <xsl:variable name="ruta">
    <xsl:choose>
     <xsl:when test="$key">#<xsl:value-of select="$key"/></xsl:when>
     <xsl:when test="@plano and @target">?plano=<xsl:value-of select="@plano"/>&amp;target=<xsl:value-of select="@target"/>#</xsl:when>
    </xsl:choose>
   </xsl:variable>
   <xsl:choose>
    <xsl:when test="string($ruta)">
     <a class="dlink" href="/actualizacion_domicilio/{$ruta}"><span><strong><xsl:choose><xsl:when test="normalize-space(@nombre)"><xsl:value-of select="@nombre"/></xsl:when><xsl:otherwise><xsl:value-of select="concat(@calle,' ',@numero)"/></xsl:otherwise></xsl:choose></strong><small><xsl:value-of select="@coto"/></small></span></a>
    </xsl:when>
    <xsl:otherwise><span class="dbox"><xsl:value-of select="@nombre"/> · Sin identificador disponible</span></xsl:otherwise>
   </xsl:choose>
  </xsl:for-each></div>
 </xsl:otherwise>
</xsl:choose>
<xsl:if test="not(Domicilio) and not(@grupo or @seleccion or @desde-plano or @total &gt; 0)">
<div class="dbox"><p>Para vincularte a una vivienda, búscala en el plano y selecciona el lote.</p>
<a class="dcta" href="/loteador/#">Buscar en el loteador</a> <xsl:if test="@entrada"><button type="button" id="buscar-planos" style="font:inherit;background:white;color:#075f55;border:1px solid #075f55;border-radius:9px;padding:10px 16px;margin:5px 0">Usar mi ubicación</button></xsl:if><section aria-live="polite" id="planos-cercanos"></section></div></xsl:if></div>
</xsl:template>
<xsl:template match="Domicilio" mode="detalle">
 <article class="detalle-domicilio" data-uid="{(@uid | @UID)[1]}">
  <xsl:if test="count(../Domicilio)=1"><h2><xsl:value-of select="@coto"/></h2><p><xsl:value-of select="@nombre"/></p></xsl:if>
  <xsl:if test="@lote"><p>Lote <xsl:value-of select="@lote"/></p></xsl:if>
  <xsl:choose>
   <xsl:when test="string-length((@uid | @UID)[1])=36">
    <a class="dlink" href="/actualizacion_domicilio/personas/#{(@uid | @UID)[1]}">Ver personas →</a>
   </xsl:when>
   <xsl:otherwise><p>La vivienda no tiene una unidad disponible para consultar personas.</p></xsl:otherwise>
  </xsl:choose>
 </article>
</xsl:template>
<xsl:template match="/loteadores"><div>
<xsl:if test="not(loteador)"><p>No encontramos loteadores publicados en esta zona.</p></xsl:if>
<xsl:for-each select="loteador[string-length(@clave) and not(translate(@clave,'abcdefghijklmnopqrstuvwxyz0123456789_-',''))]"><a class="dlink" href="/loteador/#{@clave}"><xsl:value-of select="@nombre"/> →</a></xsl:for-each>
</div></xsl:template>
<xsl:template match="/Ficha"><div class="dbox">
<xsl:choose><xsl:when test="@publicada='1'"><strong><xsl:value-of select="@coto"/></strong><p><xsl:value-of select="@etiqueta"/></p>
<button type="button" class="dcta" id="solicitar-vinculo">Solicitar vinculación</button>
<form id="solicitud-publica" hidden="hidden" style="max-width:440px">
<label>Nombre completo <input name="nombre" maxlength="100" required="required"/></label>
<label>Teléfono <input name="telefono" type="tel" required="required" maxlength="24"/></label>
<label>Correo opcional <input name="correo" type="email" maxlength="320"/></label>
<label>Relación <select name="rol"><option value="ocupante">Vivo aquí</option><option value="inquilino">Inquilino</option><option value="proveedor_propiedad">Proveedor</option><option value="contacto">Contacto</option></select></label>
<button class="dcta" type="submit">Enviar solicitud</button>
<output aria-live="polite"></output></form>
</xsl:when><xsl:otherwise>Este enlace no está disponible.</xsl:otherwise></xsl:choose>
</div></xsl:template>
</xsl:stylesheet>
