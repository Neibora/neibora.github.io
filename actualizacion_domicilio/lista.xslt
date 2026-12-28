<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
 <xsl:import href="domicilios.xslt"/>
 <xsl:template match="/"><xsl:apply-templates select="Domicilios|Fraccionamientos|loteadores" mode="lista"/></xsl:template>
 <xsl:template match="Fraccionamientos" mode="lista">
  <div xmlns="http://www.w3.org/1999/xhtml" class="lista-viviendas selector-fraccionamientos">
   <p>Selecciona un fraccionamiento para consultar sus domicilios.</p>
   <xsl:for-each select="Fraccionamiento">
    <xsl:sort select="@nombre"/>
    <a class="dlink" href="/actualizacion_domicilio/#{@clave}">
     <strong><xsl:value-of select="@nombre"/></strong>
     <span><xsl:value-of select="@total"/><xsl:choose><xsl:when test="@total=1"> domicilio</xsl:when><xsl:otherwise> domicilios</xsl:otherwise></xsl:choose></span>
    </a>
   </xsl:for-each>
  </div>
 </xsl:template>
 <xsl:template match="loteadores" mode="lista">
  <div xmlns="http://www.w3.org/1999/xhtml" class="lista-viviendas selector-loteadores">
   <p>Tu cuenta no tiene domicilios asociados. Busca tu vivienda en el loteador para solicitar la asociación.</p>
   <xsl:if test="loteador"><xsl:apply-templates select="."/></xsl:if>
   <a class="dcta" href="/loteador/">Explorar loteadores</a>
  </div>
 </xsl:template>
</xsl:stylesheet>
