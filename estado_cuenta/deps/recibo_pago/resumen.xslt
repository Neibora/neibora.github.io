<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns="http://www.w3.org/1999/xhtml">
	<xsl:import href="recibo_pago.xslt"/>
	<xsl:output method="html" encoding="UTF-8"/>
	<xsl:template match="/ReciboPago">
		<article class="receipt-summary">
			<p><xsl:value-of select="Propietario/@domicilio"/></p>
			<xsl:if test="Pago/@soloAplicado"><small>Monto aplicado según el estado de cuenta</small></xsl:if>
			<strong class="receipt-total"><xsl:call-template name="money"><xsl:with-param name="v" select="Pago/@monto"/></xsl:call-template><xsl:if test="@moneda"><xsl:text> </xsl:text><xsl:value-of select="@moneda"/></xsl:if></strong>
			<dl>
				<xsl:if test="@folio"><dt>Folio</dt><dd><xsl:value-of select="@folio"/></dd></xsl:if>
				<xsl:if test="Pago/@fechaOperacion or @fecha"><dt>Fecha</dt><dd><xsl:value-of select="Pago/@fechaOperacion | @fecha[not(../Pago/@fechaOperacion)]"/></dd></xsl:if>
				<xsl:if test="Pago/@concepto"><dt>Concepto</dt><dd><xsl:value-of select="Pago/@concepto"/></dd></xsl:if>
				<xsl:if test="Pago/@referencia"><dt>Referencia</dt><dd><xsl:value-of select="Pago/@referencia"/></dd></xsl:if>
				<xsl:if test="Pago/@referenciaOperacion"><dt>Ref. de operación</dt><dd><xsl:value-of select="Pago/@referenciaOperacion"/></dd></xsl:if>
				<xsl:if test="Pago/@fechaAplicacion"><dt>Aplicación bancaria</dt><dd><xsl:value-of select="Pago/@fechaAplicacion"/></dd></xsl:if>
				<xsl:if test="Pago/@referenciaAplicacion"><dt>Ref. bancaria</dt><dd><xsl:value-of select="Pago/@referenciaAplicacion"/></dd></xsl:if>
				<xsl:if test="Pago/@banco"><dt>Banco</dt><dd><xsl:value-of select="Pago/@banco"/></dd></xsl:if>
				<xsl:if test="Pago/@metodo"><dt>Método</dt><dd><xsl:value-of select="Pago/@metodo"/></dd></xsl:if>
				<xsl:if test="not(@origen='cuenta') or Pago/@estatus"><dt>Estado</dt><dd><xsl:apply-templates select="Pago" mode="estatus"/></dd></xsl:if>
				<xsl:for-each select="Pago/Aplicacion/Cuota">
					<dt><xsl:if test="@domicilio"><xsl:value-of select="@domicilio"/> · </xsl:if><xsl:value-of select="concat(@concepto,' ',@periodo)"/></dt>
					<dd>
						<xsl:call-template name="money"><xsl:with-param name="v" select="@cubierto"/></xsl:call-template>
						<xsl:if test="@reclassIndex">
							<button type="button" class="no-print reclass-action" data-reclass="{@reclassIndex}" aria-haspopup="dialog">Reclasificar</button>
						</xsl:if>
					</dd>
				</xsl:for-each>
			</dl>
			<xsl:call-template name="remanentes"/>
		</article>
	</xsl:template>
</xsl:stylesheet>
