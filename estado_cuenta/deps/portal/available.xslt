<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
  <!-- Compatibilidad con el menú anterior que ofrecía el reporte sin coto. -->
  <xsl:variable name="availableModules" select="/portal/modulos/modulo[normalize-space(@href)]
    [not(@exists='0' or @exists='false' or @disponible='0' or @disponible='false')]
    [@exists='1' or @disponible='1' or not(@href='/estado_resultados#guest' or @href='/estado_resultados/#guest')]"/>
  <xsl:param xmlns:session="http://panax.io/session" name="session:status"/>
  <xsl:variable xmlns:session="http://panax.io/session" name="guestMap"
    select="$session:status='unauthorized' and /portal/modulos and not(/portal/@tieneDomicilios)
      and not(/portal/modulos/modulo[@id='loteador' or @href='/loteador' or @href='/loteador/' or @href='/loteador/#'])"/>
  <xsl:variable name="moduleCount" select="count($availableModules) + number($guestMap)"/>
  <!-- Los enlaces del menú pueden venir de versiones anteriores del servidor. -->
  <xsl:attribute-set name="module-link">
    <xsl:attribute name="href">
      <xsl:variable name="path" select="substring-before(concat(substring-before(concat(@href,'#'),'#'),'?'),'?')"/>
      <xsl:variable name="tail" select="substring(@href,string-length($path)+1)"/>
      <xsl:variable name="lower" select="translate($path,'INDEXHTML','indexhtml')"/>
      <xsl:choose>
        <xsl:when test="($path='/actualizacion_domicilio/' or $path='/actualizacion_domicilio') and substring-after(@href,'#')='domicilios'">
          <xsl:value-of select="concat('/actualizacion_domicilio/',substring-before($tail,'#'),'#')"/>
        </xsl:when>
        <xsl:when test="$lower='index.html' or $lower='index.htm'"><xsl:value-of select="concat('./',$tail)"/></xsl:when>
        <xsl:when test="substring($lower,string-length($path)-10)='/index.html'">
          <xsl:value-of select="concat(substring($path,1,string-length($path)-10),$tail)"/>
        </xsl:when>
        <xsl:when test="substring($lower,string-length($path)-9)='/index.htm'">
          <xsl:value-of select="concat(substring($path,1,string-length($path)-9),$tail)"/>
        </xsl:when>
        <xsl:otherwise><xsl:value-of select="@href"/></xsl:otherwise>
      </xsl:choose>
    </xsl:attribute>
  </xsl:attribute-set>
</xsl:stylesheet>
