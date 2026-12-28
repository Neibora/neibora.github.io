<xsl:stylesheet version="1.0"
  xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns="http://www.w3.org/1999/xhtml"
  xmlns:xo="http://panax.io/xover"
  xmlns:state="http://panax.io/state">

	<xsl:output method="html" indent="yes" encoding="utf-8"/>
	<xsl:strip-space elements="*"/>

	<xsl:key name="cuotas" match="Cuotas/Cuota" use="'cuotas'"/>
	<xsl:key name="firmas" match="Firmas/Firma" use="'firmas'"/>

	<xsl:template name="money">
		<xsl:param name="v"/>
		<xsl:text>$</xsl:text>
		<xsl:value-of select="format-number(number($v), '#,##0.00')"/>
	</xsl:template>

	<xsl:template match="/ReciboPago">
		<section class="mx-auto py-8 px-4 sm:px-6 max-w-7xl">
			<div class="no-print receipt-tools">
				<button type="button" onclick="openReceiptSummary()">Ver resumen</button>
			</div>
			<style>
				<![CDATA[
[xo-slot] { cursor: pointer; }
.receipt-primary { color: #004d40; }
.mock td, .mock p, .mock li { color: silver; }
]]>
			</style>
			<div class="bg-white dark:bg-slate-900 shadow-2xl rounded-xl overflow-hidden print-shadow-none border border-slate-200 dark:border-slate-800">
				<div class="h-2 bg-gradient-to-r from-primary via-secondary to-accent"></div>

				<div class="p-8 md:p-12">
					<div class="flex flex-col md:flex-row justify-between items-start mb-10 gap-8">
						<div>
							<img alt="Neibora Property Management" class="h-16 mb-4" src="/assets/img/logo.png"/>
							<h2 class="text-sm font-semibold tracking-wider receipt-primary dark:text-accent uppercase">
								Administración de Condominios
							</h2>
						</div>

						<div class="text-right">
							<p class="text-slate-500 dark:text-slate-400 mb-1">
								<xsl:value-of select="@lugar"/>
							</p>
							<xsl:apply-templates select="@fecha"/>
							<xsl:if test="@folio">
							<p class="text-slate-500 dark:text-slate-400 mt-2">
								Folio:
								<span class="font-bold text-red-600">
									<xsl:value-of select="@folio"/>
								</span>
							</p>
							</xsl:if>
						</div>
					</div>

					<div class="mb-8">
						<h1 class="text-2xl font-bold receipt-primary dark:text-white border-b-2 border-accent inline-block pb-1 mb-4">
							<xsl:if test="Propietario/@nombre">
							<div>
								At'n. <xsl:value-of select="Propietario/@nombre"/>
							</div>
							</xsl:if>
							<div>
								<xsl:value-of select="Propietario/@domicilio"/>
							</div>
						</h1>

						<p class="text-lg font-medium text-slate-700 dark:text-slate-300">
							<xsl:value-of select="@titulo"/>
						</p>

						<div class="mt-4 text-slate-600 dark:text-slate-400 leading-relaxed max-w-none space-y-2">
							<p>
								<xsl:choose><xsl:when test="Pago/@soloAplicado">Aplicaciones registradas para</xsl:when><xsl:otherwise>Se hace constar la recepción del pago para</xsl:otherwise></xsl:choose>
								<strong>
									<xsl:value-of select="Propietario/@domicilio"/>
								</strong>,
								<xsl:if test="not(@origen='cuenta') or Pago/@estatus">
								con estatus de pago
								<strong>
									<xsl:apply-templates mode="estatus" select="Pago"/>
								</strong>,
								</xsl:if>
								por la cantidad de
								<strong>
									<xsl:call-template name="money">
										<xsl:with-param name="v" select="Pago/@monto"/>
									</xsl:call-template>
								</strong>.
							</p>
						</div>
					</div>

					<div class="mt-10">
						<h3 class="text-[10px] font-bold receipt-primary dark:text-accent uppercase tracking-widest mb-4">
							Datos del pago
						</h3>

						<div class="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
							<table class="w-full text-sm text-left">
								<tbody class="divide-y divide-slate-200 dark:divide-slate-800">
									<xsl:for-each select="Pago/@concepto | Pago/@referencia">
										<tr><td class="px-6 py-3 font-bold"><xsl:choose><xsl:when test="name()='concepto'">Concepto</xsl:when><xsl:otherwise>Referencia</xsl:otherwise></xsl:choose></td><td class="px-6 py-3"><xsl:value-of select="."/></td></tr>
									</xsl:for-each>
									<tr class="bg-green-50 dark:bg-emerald-950/40">
										<td class="px-6 py-4 font-bold receipt-primary dark:text-accent uppercase text-xs">
											<xsl:choose><xsl:when test="Pago/@soloAplicado">Monto aplicado</xsl:when><xsl:otherwise>Monto recibido</xsl:otherwise></xsl:choose>
										</td>
										<td class="px-6 py-4 text-right font-black text-xl receipt-primary dark:text-accent font-mono">
											<xsl:call-template name="money">
												<xsl:with-param name="v" select="Pago/@monto"/>
											</xsl:call-template>
										</td>
									</tr>

									<xsl:if test="Pago/@montoLetra">
									<tr>
										<td class="px-6 py-3 font-bold">Cantidad con letra</td>
										<td class="px-6 py-3 font-bold">
											<xsl:value-of select="Pago/@montoLetra"/>
										</td>
									</tr>
									</xsl:if>

									<xsl:if test="Pago/@metodo">
									<tr>
										<td class="px-6 py-3 font-bold">Método de pago</td>
										<td class="px-6 py-3">
											<xsl:value-of select="Pago/@metodo"/>
										</td>
									</tr>
									</xsl:if>

									<xsl:if test="Pago/@fechaOperacion or Pago/@referenciaOperacion">
									<tr>
										<td class="px-6 py-3 font-bold">Fecha y hora de operación</td>
										<td class="px-6 py-3">
											<xsl:value-of select="Pago/@fechaOperacion"/>
											<span class="mx-3">
												<xsl:apply-templates select="Pago/@referenciaOperacion"/>
											</span>
										</td>
									</tr>
									</xsl:if>

									<xsl:if test="Pago/@fechaAplicacion or Pago/@referenciaAplicacion">
									<tr>
										<td class="px-6 py-3 font-bold">Fecha y hora de aplicación</td>
										<td class="px-6 py-3">
											<xsl:value-of select="Pago/@fechaAplicacion"/>
											<span class="mx-3">
												<xsl:apply-templates select="Pago/@referenciaAplicacion"/>
											</span>
										</td>
									</tr>
									</xsl:if>

									<xsl:if test="not(@origen='cuenta') or Pago/@estatus">
									<tr>
										<td class="px-6 py-3 font-bold">Estatus</td>
										<td class="px-6 py-3">
											<xsl:apply-templates mode="estatus" select="Pago"/>
										</td>
									</tr>
									</xsl:if>

									<xsl:if test="Pago/@banco">
									<tr>
										<td class="px-6 py-3 font-bold">Banco</td>
										<td class="px-6 py-3">
											<xsl:value-of select="Pago/@banco"/>
										</td>
									</tr>
									</xsl:if>

									<xsl:if test="Pago/@beneficiario">
									<tr>
										<td class="px-6 py-3 font-bold">Beneficiario</td>
										<td class="px-6 py-3">
											<xsl:value-of select="Pago/@beneficiario"/>
										</td>
									</tr>
									</xsl:if>
								</tbody>
							</table>
						</div>
					</div>

					<xsl:call-template name="remanentes"/>
					<xsl:if test="Pago/Aplicacion/Cuota">
					<div class="mt-10">
						<h3 class="text-[10px] font-bold receipt-primary dark:text-accent uppercase tracking-widest mb-4">
							Desglose de aplicación de pago
						</h3>

						<div class="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 mb-4">
							<table class="w-full text-sm text-left">
								<thead class="bg-slate-50 dark:bg-slate-800 receipt-primary dark:text-accent uppercase text-xs font-bold">
									<tr>
										<xsl:if test="Pago/Aplicacion/Cuota/@domicilio"><th class="px-6 py-4">Domicilio</th></xsl:if>
										<xsl:if test="Pago/Aplicacion/Cuota/@periodo"><th class="px-6 py-4">Periodo</th></xsl:if>
										<th class="px-6 py-4">Concepto</th>
										<xsl:if test="Pago/Aplicacion/Cuota/@importe"><th class="px-6 py-4 text-right">Importe</th></xsl:if>
										<th class="px-6 py-4 text-right">Cubierto</th>
										<xsl:if test="Pago/Aplicacion/Cuota/@estado"><th class="px-6 py-4 text-right">Estado</th></xsl:if>
									</tr>
								</thead>
								<tbody class="divide-y divide-slate-200 dark:divide-slate-800">
									<xsl:for-each select="Pago/Aplicacion/Cuota">
										<tr>
											<xsl:if test="../Cuota/@domicilio"><td class="px-6 py-3"><xsl:value-of select="@domicilio"/></td></xsl:if>
											<xsl:if test="../Cuota/@periodo">
											<td class="px-6 py-3 font-medium">
												<xsl:value-of select="@periodo"/>
											</td></xsl:if>
											<td class="px-6 py-3">
												<xsl:value-of select="@concepto"/>
											</td>
											<xsl:if test="../Cuota/@importe">
											<td class="px-6 py-3 text-right font-mono">
												<xsl:call-template name="money">
													<xsl:with-param name="v" select="@importe"/>
												</xsl:call-template>
											</td></xsl:if>
											<td class="px-6 py-3 text-right font-mono">
												<xsl:call-template name="money">
													<xsl:with-param name="v" select="@cubierto"/>
												</xsl:call-template>
											</td>
											<xsl:if test="../Cuota/@estado">
											<td class="px-6 py-3 text-right font-bold">
												<xsl:value-of select="@estado"/>
											</td></xsl:if>
										</tr>
									</xsl:for-each>
								</tbody>
							</table>
						</div>
					</div>
					</xsl:if>

					<xsl:if test="Observaciones/Texto or Cuotas/Cuota">
					<div class="mt-10 border-l-4 border-accent pl-6">
						<h3 class="text-[10px] font-bold receipt-primary dark:text-accent uppercase tracking-widest mb-4">
							Observaciones
						</h3>

						<div class="space-y-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
							<xsl:if test="Cuotas/Cuota[@estado='Liquidado']">
								<p>
									<strong>Cubre en su totalidad</strong> las siguientes cuotas mensuales de mantenimiento de
									<strong>
										<xsl:value-of select="Propietario/@domicilio"/>
									</strong>:
									<xsl:for-each select="Cuotas/Cuota[@estado='Liquidado']">
										<xsl:value-of select="@periodo"/>
										<xsl:if test="position() != last()">, </xsl:if>
									</xsl:for-each>.
								</p>
							</xsl:if>

							<xsl:if test="Cuotas/Cuota[@estado='Parcial']">
								<p>
									<strong>Cubre parcialmente</strong> las siguientes cuotas mensuales de mantenimiento de
									<strong>
										<xsl:value-of select="Propietario/@domicilio"/>
									</strong>:
									<xsl:for-each select="Cuotas/Cuota[@estado='Parcial']">
										<xsl:value-of select="@periodo"/>
										<xsl:if test="position() != last()">, </xsl:if>
									</xsl:for-each>.
								</p>
							</xsl:if>
							<xsl:for-each select="Observaciones/Texto">
								<p class="mt-6 italic text-xs bg-slate-50 dark:bg-slate-800 p-3 rounded-lg">
									<strong>
										Nota <xsl:value-of select="position()"/>:
									</strong>
									<xsl:text> </xsl:text>
									<xsl:value-of select="normalize-space(.)"/>
								</p>
							</xsl:for-each>
						</div>
					</div>
					</xsl:if>

					<xsl:if test="Firmas/Firma">
					<div class="mt-16 pt-2 border-t border-slate-100 dark:border-slate-800">
						<p class="text-slate-500 mb-6 uppercase text-xs tracking-widest font-bold text-center">Atentamente</p>

						<xsl:variable name="firmasCount" select="count(Firmas/Firma)"/>
						<xsl:variable name="gridClass">
							<xsl:choose>
								<xsl:when test="$firmasCount = 1">grid grid-cols-1 justify-center</xsl:when>
								<xsl:when test="$firmasCount = 2">grid grid-cols-1 sm:grid-cols-2</xsl:when>
								<xsl:when test="$firmasCount = 3">grid grid-cols-1 sm:grid-cols-3</xsl:when>
								<xsl:when test="$firmasCount = 4">grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4</xsl:when>
								<xsl:otherwise>grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4</xsl:otherwise>
							</xsl:choose>
						</xsl:variable>

						<div class="{$gridClass} gap-8 items-start">
							<xsl:for-each select="Firmas/Firma">
								<div class="text-center">
									<div class="w-48 h-1 bg-slate-200 dark:bg-slate-700 mx-auto mb-4"></div>
									<p class="font-bold text-slate-800 dark:text-slate-100">
										<xsl:choose>
											<xsl:when test="normalize-space(@nombre)!=''">
												<xsl:value-of select="@nombre"/>
											</xsl:when>
											<xsl:otherwise>
												<xsl:text>____________________________</xsl:text>
											</xsl:otherwise>
										</xsl:choose>
									</p>
									<p class="text-sm text-slate-500 dark:text-slate-400 italic">
										<xsl:value-of select="@cargo"/>
									</p>
								</div>
							</xsl:for-each>
						</div>
					</div>
					</xsl:if>
				</div>

				<xsl:if test="@sitio or @correo or @marca">
				<footer class="bg-slate-50 dark:bg-slate-800/50 p-6 flex flex-wrap justify-center gap-8 border-t border-slate-200 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400">
					<div class="flex items-center gap-2">
						<span class="material-icons receipt-primary dark:text-accent text-base">language</span>
						<span>
							<xsl:value-of select="@sitio"/>
						</span>
					</div>
					<div class="flex items-center gap-2">
						<span class="material-icons receipt-primary dark:text-accent text-base">email</span>
						<span>
							<xsl:value-of select="@correo"/>
						</span>
					</div>
					<div class="flex items-center gap-2">
						<span class="material-icons receipt-primary dark:text-accent text-base">business_center</span>
						<span>
							<xsl:value-of select="@marca"/> Administración
						</span>
					</div>
				</footer>
				</xsl:if>
			</div>
		</section>
	</xsl:template>

	<xsl:template name="remanentes">
		<xsl:for-each select="Pago/@saldoFavor | Pago/@porDevolver | Pago/@devuelto">
			<p><xsl:choose>
				<xsl:when test="name()='saldoFavor'">Saldo a favor</xsl:when>
				<xsl:when test="name()='porDevolver'">Pendiente de devolución</xsl:when>
				<xsl:otherwise>Devuelto</xsl:otherwise>
			</xsl:choose><xsl:text> · </xsl:text><xsl:call-template name="money"><xsl:with-param name="v" select="."/></xsl:call-template></p>
		</xsl:for-each>
	</xsl:template>

	<xsl:template match="@fecha">
		<p class="text-sm font-semibold text-slate-700 dark:text-slate-200">
			<xsl:value-of select="."/>
		</p>
	</xsl:template>

	<xsl:template match="Pago" mode="estatus">
		<xsl:choose>
			<xsl:when test="../@origen='cuenta'"/>
			<xsl:when test="@fechaAplicacion!=''">
				En firme
			</xsl:when>
			<xsl:otherwise>
				En proceso
			</xsl:otherwise>
		</xsl:choose>
		<xsl:value-of select="@estatus"/>
	</xsl:template>

	<xsl:template match="@referenciaOperacion|@referenciaAplicacion">
		Ref. bancaria: <xsl:value-of select="."/>
	</xsl:template>

</xsl:stylesheet>
