<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0"
	xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
	xmlns="http://www.w3.org/1999/xhtml"
	xmlns:xo="http://panax.io/xover">
	<xsl:import href="domicilios.xslt"/><xsl:output method="html" encoding="UTF-8" indent="yes"/>
	<xsl:variable name="root" select="/ActualizacionDomicilio"/>

	<xsl:template match="/ActualizacionDomicilio">
		<div class="app-shell detalle-domicilio" data-uid="{Domicilio/@uid}" data-nombre="{Domicilio/@nombre}">
			<style>
				<![CDATA[
				:root{--primary:#075f55;--secondary:#0d8172;--ink:#17332f;--muted:#64748b;--line:#dbe6e3;--surface:#fff;--bg:#f4f8f7;--danger:#b42318}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:Inter,system-ui,sans-serif}button,input,select,textarea{font:inherit}#domicilio-status{padding:3rem;text-align:center;color:var(--muted)}.app-shell{min-height:100vh}.topbar{position:sticky;top:0;z-index:20;background:rgba(255,255,255,.96);backdrop-filter:blur(12px);border-bottom:1px solid var(--line)}.topbar-inner{max-width:1160px;margin:auto;padding:13px 22px;display:flex;align-items:center;justify-content:space-between;gap:16px}.brand{display:flex;align-items:center;gap:11px}.brand img{width:40px}.brand strong,.brand span{display:block}.brand span{font-size:12px;color:var(--muted)}.unit{padding:8px 13px;background:#e4f3f0;color:var(--primary);border-radius:999px;font-weight:700}.progress{height:4px;background:#e6efed}.progress span{display:block;height:100%;background:linear-gradient(90deg,var(--primary),#27a98f);transition:width .25s}.container{max-width:1160px;margin:auto;padding:28px 22px 104px}.hero{display:flex;justify-content:space-between;gap:20px;align-items:end;margin-bottom:22px}h1{margin:0;font-size:clamp(25px,4vw,38px);letter-spacing:-.04em}.hero p{margin:8px 0 0;color:var(--muted)}.progress-label{font-size:13px;color:var(--primary);font-weight:700;white-space:nowrap}.notice{display:flex;gap:12px;padding:14px 16px;margin-bottom:20px;background:#fff8e6;border:1px solid #f4d88e;border-radius:13px;font-size:14px}.workspace{display:grid;grid-template-columns:220px minmax(0,1fr);gap:18px}.tabs{display:flex;flex-direction:column;gap:5px;align-self:start;position:sticky;top:88px;background:#e9efee;border:1px solid var(--line);border-radius:15px;padding:7px}.tab{border:0;background:transparent;color:#48605c;text-align:left;padding:12px 13px;border-radius:10px;cursor:pointer;font-weight:600;display:flex;align-items:center;gap:10px}.tab .material-icons{font-size:20px}.tab.active{background:var(--primary);color:#fff;box-shadow:0 7px 18px rgba(7,95,85,.2)}.panel[hidden]{display:none}.panel.active{animation:reveal .18s ease-out}@keyframes reveal{from{opacity:.35;transform:translateY(4px)}}.card{background:var(--surface);border:1px solid var(--line);border-radius:17px;padding:22px;box-shadow:0 10px 30px rgba(18,48,44,.05)}.panel-head,.record-head{display:flex;align-items:flex-start;justify-content:space-between;gap:15px}.panel-head{margin-bottom:20px}.panel-title{display:flex;gap:10px;align-items:center;margin:0;font-size:19px}.panel-title .material-icons{color:var(--secondary)}.section-help{margin:6px 0 0;color:var(--muted);font-size:13px}.fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:15px}.field.full{grid-column:1/-1}label{display:block;font-size:13px;font-weight:600;margin-bottom:6px}input,select,textarea{width:100%;border:1px solid #cbd8d5;border-radius:9px;padding:10px 11px;background:#fff;color:var(--ink);outline:none}input:focus,select:focus,textarea:focus{border-color:var(--secondary);box-shadow:0 0 0 3px rgba(13,129,114,.12)}textarea{min-height:100px;resize:vertical}.required:after{content:' *';color:var(--danger)}.invalid{border-color:var(--danger)!important}.record-list{display:grid;gap:14px}.empty{border:1px dashed #b8cbc7;padding:30px;text-align:center;border-radius:13px;color:var(--muted)}.record{border:1px solid var(--line);border-radius:14px;padding:17px;background:#fbfdfc}.record-head{margin-bottom:15px}.record-title{display:flex;align-items:center;gap:9px}.record-id{font-size:11px;color:var(--muted);background:#eaf1ef;padding:4px 8px;border-radius:999px}.btn{border:0;border-radius:9px;padding:10px 14px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:7px}.btn .material-icons{font-size:19px}.btn.primary{background:var(--primary);color:#fff}.btn.secondary{background:#e5efed;color:var(--primary)}.btn.danger{background:#fff0ee;color:var(--danger);padding:7px 10px}.photo-field{grid-column:1/-1}.photo-box{display:flex;align-items:center;gap:15px;padding:12px;border:1px dashed #abc3be;border-radius:12px;background:#f6faf9}.photo-preview{width:92px;height:76px;border-radius:10px;object-fit:cover;background:#dfeae8}.photo-placeholder{width:92px;height:76px;border-radius:10px;background:#e4eeec;color:#6d8581;display:grid;place-items:center}.photo-copy strong,.photo-copy span{display:block}.photo-copy span{font-size:12px;color:var(--muted);margin:4px 0 9px}.photo-copy input{display:none}.upload{display:inline-flex;align-items:center;gap:6px;background:#e5efed;color:var(--primary);padding:8px 11px;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer}.actions{position:fixed;bottom:0;left:0;right:0;z-index:20;background:rgba(255,255,255,.96);border-top:1px solid var(--line);backdrop-filter:blur(12px)}.actions-inner{max-width:1160px;margin:auto;padding:12px 22px;display:flex;justify-content:space-between;align-items:center;gap:12px}.save-state{font-size:13px;color:var(--muted)}.buttons{display:flex;gap:9px}.hint{font-size:11px;color:var(--muted);margin:5px 0 0}@media(max-width:800px){.workspace{grid-template-columns:1fr}.tabs{position:static;flex-direction:row;overflow:auto}.tab{min-width:max-content}.tab span:last-child{display:none}.fields{grid-template-columns:1fr}.field.full,.photo-field{grid-column:auto}.container{padding:20px 13px 112px}.topbar-inner,.actions-inner{padding-left:13px;padding-right:13px}.hero{align-items:start}.progress-label,.save-state{display:none}.buttons{width:100%}.buttons .btn{flex:1}}@media(max-width:480px){.panel-head{display:block}.panel-head .btn{width:100%;margin-top:14px}.photo-box{align-items:flex-start}.photo-preview,.photo-placeholder{width:72px;height:72px}}
			]]>
			</style>
			<style>
				<![CDATA[
				.panel{display:none}.panel[data-panel="domicilio"]{display:block}
				.address-fields{border:0;padding:0;margin:0;min-width:0}
				.address-fields:disabled :is(input,select){opacity:1;color:var(--ink);-webkit-text-fill-color:currentColor;background:#f4f8f7;cursor:default}
				.address-fields:not(:disabled) + .address-readonly{display:none}
				.address-readonly{display:block;margin-top:12px;color:var(--muted)}
				html[data-domicilio-tab] .panel{display:none}
				html[data-domicilio-tab="domicilio"] [data-panel="domicilio"],html[data-domicilio-tab="contactos"] [data-panel="contactos"],html[data-domicilio-tab="residentes"] [data-panel="residentes"],html[data-domicilio-tab="mascotas"] [data-panel="mascotas"],html[data-domicilio-tab="vehiculos"] [data-panel="vehiculos"],html[data-domicilio-tab="tags"] [data-panel="tags"],html[data-domicilio-tab="eventos"] [data-panel="eventos"],html[data-domicilio-tab="accesos"] [data-panel="accesos"],html[data-domicilio-tab="fiscal"] [data-panel="fiscal"],html[data-domicilio-tab="personas"] [data-panel="personas"],html[data-domicilio-tab="preferencias"] [data-panel="preferencias"]{display:block}
				.tab[data-tab="domicilio"]{background:var(--primary);color:#fff;box-shadow:0 7px 18px rgba(7,95,85,.2)}
				html[data-domicilio-tab] .tab[data-tab="domicilio"]{background:transparent;color:#48605c;box-shadow:none}
				html[data-domicilio-tab="domicilio"] [data-tab="domicilio"],html[data-domicilio-tab="contactos"] [data-tab="contactos"],html[data-domicilio-tab="residentes"] [data-tab="residentes"],html[data-domicilio-tab="mascotas"] [data-tab="mascotas"],html[data-domicilio-tab="vehiculos"] [data-tab="vehiculos"],html[data-domicilio-tab="tags"] [data-tab="tags"],html[data-domicilio-tab="eventos"] [data-tab="eventos"],html[data-domicilio-tab="accesos"] [data-tab="accesos"],html[data-domicilio-tab="fiscal"] [data-tab="fiscal"],html[data-domicilio-tab="personas"] [data-tab="personas"],html[data-domicilio-tab="preferencias"] [data-tab="preferencias"]{background:var(--primary);color:#fff;box-shadow:0 7px 18px rgba(7,95,85,.2)}
				]]>
			</style>

			<div class="container">
				<xsl:if test="Domicilio/@uid">
                          <div class="home-operations" hidden="hidden">

                            <xsl:if test="Domicilio/@plano">
                              <xsl:if test="Domicilio/@target"><a class="dlink" ><xsl:attribute name="href">/loteador/?<xsl:if test="Domicilio/@publicUid">uid=<xsl:value-of select="Domicilio/@publicUid"/>&amp;</xsl:if>target=<xsl:value-of select="Domicilio/@target"/>#<xsl:value-of select="Domicilio/@plano"/></xsl:attribute>Ver en el plano</a></xsl:if>
                              <xsl:if test="Domicilio/@cuenta"><a class="dlink" href="/estado_cuenta/?{Domicilio/@cuenta}#{Domicilio/@plano}">Estado de cuenta</a></xsl:if>
                            </xsl:if>
                          </div>
                        </xsl:if>
						<form id="domicilio-form" novalidate="novalidate">
					<div class="workspace">
						<nav class="tabs" role="tablist" aria-label="Información del domicilio">
							<xsl:call-template name="tab">
								<xsl:with-param name="id">domicilio</xsl:with-param>
								<xsl:with-param name="icon">home</xsl:with-param>
								<xsl:with-param name="label">Domicilio</xsl:with-param>
							</xsl:call-template>
							<xsl:choose>
								<xsl:when test="Domicilio/@gestion='1'">
									<xsl:call-template name="tab">
										<xsl:with-param name="id">personas</xsl:with-param>
										<xsl:with-param name="label">Personas</xsl:with-param>
									</xsl:call-template>
								</xsl:when>
								<xsl:otherwise>
							<xsl:call-template name="tab">
								<xsl:with-param name="id">contactos</xsl:with-param>
								<xsl:with-param name="icon">contact_phone</xsl:with-param>
								<xsl:with-param name="label">Contactos</xsl:with-param>
							</xsl:call-template>
							<xsl:call-template name="tab">
								<xsl:with-param name="id">residentes</xsl:with-param>
								<xsl:with-param name="icon">groups</xsl:with-param>
								<xsl:with-param name="label">Residentes</xsl:with-param>
							</xsl:call-template>
								</xsl:otherwise>
							</xsl:choose>
							<xsl:call-template name="tab">
								<xsl:with-param name="id">mascotas</xsl:with-param>
								<xsl:with-param name="icon">pets</xsl:with-param>
								<xsl:with-param name="label">Mascotas</xsl:with-param>
							</xsl:call-template>
							<xsl:call-template name="tab">
								<xsl:with-param name="id">vehiculos</xsl:with-param>
								<xsl:with-param name="icon">directions_car</xsl:with-param>
								<xsl:with-param name="label">Vehículos</xsl:with-param>
							</xsl:call-template>
							<xsl:if test="Domicilio/@gestion='1'">
								<xsl:call-template name="tab">
									<xsl:with-param name="id">accesos</xsl:with-param>
									<xsl:with-param name="icon">key</xsl:with-param>
									<xsl:with-param name="label">Accesos</xsl:with-param>
								</xsl:call-template>
								<xsl:call-template name="tab">
									<xsl:with-param name="id">tags</xsl:with-param>
									<xsl:with-param name="icon">sell</xsl:with-param>
									<xsl:with-param name="label">Tags vehiculares</xsl:with-param>
								</xsl:call-template>
								<xsl:call-template name="tab">
									<xsl:with-param name="id">eventos</xsl:with-param>
									<xsl:with-param name="icon">history</xsl:with-param>
									<xsl:with-param name="label">Eventos de acceso</xsl:with-param>
								</xsl:call-template>
								<xsl:call-template name="tab">
									<xsl:with-param name="id">fiscal</xsl:with-param>
									<xsl:with-param name="icon">receipt_long</xsl:with-param>
									<xsl:with-param name="label">Datos fiscales</xsl:with-param>
								</xsl:call-template>
							</xsl:if>
							<xsl:call-template name="tab">
								<xsl:with-param name="id">preferencias</xsl:with-param>
								<xsl:with-param name="icon">notifications</xsl:with-param>
								<xsl:with-param name="label">Preferencias</xsl:with-param>
							</xsl:call-template>
						</nav>
						<div class="panels">
							<section class="panel card" data-panel="domicilio">
								<xsl:call-template name="panel-head">
									<xsl:with-param name="icon">home</xsl:with-param>
									<xsl:with-param name="title">Información del domicilio</xsl:with-param>
									<xsl:with-param name="help">Verifica la ubicación y características de la vivienda.</xsl:with-param>
								</xsl:call-template>
								<fieldset class="fields address-fields" disabled="disabled" aria-label="Información del domicilio">
									<xsl:apply-templates select="Configuracion/Campos[@grupo='domicilio']/Campo" mode="input"/>
								</fieldset>
								<small class="address-readonly">Solo el administrador del coto puede modificar estos datos.</small>
							</section>
							<xsl:choose>
								<xsl:when test="Domicilio/@gestion='1'">
									<xsl:call-template name="collection-panel">
										<xsl:with-param name="panel">personas</xsl:with-param>
										<xsl:with-param name="label">Personas</xsl:with-param>
									</xsl:call-template>
								</xsl:when>
								<xsl:otherwise>
							<xsl:call-template name="collection-panel">
								<xsl:with-param name="panel">contactos</xsl:with-param>
								<xsl:with-param name="icon">contact_phone</xsl:with-param>
								<xsl:with-param name="title">Propietarios y administradores</xsl:with-param>
								<xsl:with-param name="help">Incluye a los propietarios, residan o no en la vivienda, y a sus administradores autorizados.</xsl:with-param>
								<xsl:with-param name="add">contacto</xsl:with-param>
								<xsl:with-param name="label">Agregar contacto</xsl:with-param>
								<xsl:with-param name="nodes" select="Contactos/Contacto"/>
							</xsl:call-template>
							<xsl:call-template name="collection-panel">
								<xsl:with-param name="panel">residentes</xsl:with-param>
								<xsl:with-param name="icon">groups</xsl:with-param>
								<xsl:with-param name="title">Residentes</xsl:with-param>
								<xsl:with-param name="help">Registra individualmente a quienes viven en el domicilio y su fotografía para biométricos.</xsl:with-param>
								<xsl:with-param name="add">residente</xsl:with-param>
								<xsl:with-param name="label">Agregar residente</xsl:with-param>
								<xsl:with-param name="nodes" select="Residentes/Residente"/>
							</xsl:call-template>
								</xsl:otherwise>
							</xsl:choose>
							<xsl:call-template name="collection-panel">
								<xsl:with-param name="panel">mascotas</xsl:with-param>
								<xsl:with-param name="icon">pets</xsl:with-param>
								<xsl:with-param name="title">Mascotas</xsl:with-param>
								<xsl:with-param name="help">Agrega los datos y una fotografía que facilite su identificación.</xsl:with-param>
								<xsl:with-param name="add">mascota</xsl:with-param>
								<xsl:with-param name="label">Agregar mascota</xsl:with-param>
								<xsl:with-param name="nodes" select="Mascotas/Mascota"/>
							</xsl:call-template>
							<xsl:call-template name="collection-panel">
								<xsl:with-param name="panel">vehiculos</xsl:with-param>
								<xsl:with-param name="icon">directions_car</xsl:with-param>
								<xsl:with-param name="title">Vehículos autorizados</xsl:with-param>
								<xsl:with-param name="help">Registra los automóviles con acceso y agrega una fotografía de referencia.</xsl:with-param>
								<xsl:with-param name="add">vehiculo</xsl:with-param>
								<xsl:with-param name="label">Agregar vehículo</xsl:with-param>
								<xsl:with-param name="nodes" select="Vehiculos/Vehiculo"/>
							</xsl:call-template>
							<xsl:if test="Domicilio/@gestion='1'">
								<xsl:call-template name="collection-panel">
									<xsl:with-param name="panel">accesos</xsl:with-param>
								</xsl:call-template>
								<xsl:call-template name="collection-panel">
									<xsl:with-param name="panel">tags</xsl:with-param>
								</xsl:call-template>
								<xsl:call-template name="collection-panel">
									<xsl:with-param name="panel">eventos</xsl:with-param>
								</xsl:call-template>
								<xsl:call-template name="collection-panel">
									<xsl:with-param name="panel">fiscal</xsl:with-param>
								</xsl:call-template>
							</xsl:if>
							<section class="panel card" data-panel="preferencias">
								<xsl:call-template name="panel-head">
									<xsl:with-param name="icon">notifications</xsl:with-param>
									<xsl:with-param name="title">Preferencias y emergencia</xsl:with-param>
									<xsl:with-param name="help">Define el canal de comunicación y un contacto para emergencias.</xsl:with-param>
								</xsl:call-template>
								<div class="fields">
									<xsl:apply-templates select="Configuracion/Campos[@grupo='preferencias']/Campo" mode="input"/>
								</div>
							</section>
						</div>
					</div>
				</form>
			</div>
			<xsl:if test="not(Domicilio/@uid)">
                <div class="actions"><div class="actions-inner">
                    <span id="save-state" role="status"/>
                    <button type="button" class="btn primary" onclick="actualizacionDomicilio.save()">Guardar cambios</button>
                </div></div>
            </xsl:if>
        </div>
    </xsl:template>

	<xsl:template name="tab">
		<xsl:param name="id"/>
		<xsl:param name="icon"/>
		<xsl:param name="label"/>
		<button type="button" class="tab" role="tab" data-tab="{$id}">
			<span class="material-icons">
				<xsl:value-of select="$icon"/>
			</span>
			<span>
				<xsl:value-of select="$label"/>
			</span>
		</button>
	</xsl:template>
	<xsl:template name="panel-head">
		<xsl:param name="icon"/>
		<xsl:param name="title"/>
		<xsl:param name="help"/>
		<div class="panel-head">
			<div>
				<h2 class="panel-title">
					<span class="material-icons">
						<xsl:value-of select="$icon"/>
					</span>
					<xsl:value-of select="$title"/>
				</h2>
				<p class="section-help">
					<xsl:value-of select="$help"/>
				</p>
			</div>
		</div>
	</xsl:template>
	<xsl:template name="collection-panel">
		<xsl:param name="panel"/>
		<xsl:param name="icon"/>
		<xsl:param name="title"/>
		<xsl:param name="help"/>
		<xsl:param name="add"/>
		<xsl:param name="label"/>
		<xsl:param name="nodes"/>
		<section class="panel card" data-panel="{$panel}">
			<xsl:choose>
			<xsl:when test="Domicilio/@gestion='1' and ($panel='personas' or $panel='vehiculos' or $panel='tags' or $panel='eventos' or $panel='fiscal' or $panel='accesos')">
				<div class="home-panel home-inline" data-vivienda="{Domicilio/@publicUid}" data-direccion="{Domicilio/@nombre}" data-grupo="{$panel}">
					<p role="status">Consultando permisos…</p>
				</div>
			</xsl:when>
			<xsl:otherwise>
			<div class="panel-head">
				<div>
					<h2 class="panel-title">
						<span class="material-icons">
							<xsl:value-of select="$icon"/>
						</span>
						<xsl:value-of select="$title"/>
					</h2>
					<p class="section-help">
						<xsl:value-of select="$help"/>
					</p>
				</div>
				<button type="button" class="btn primary" data-add="{$add}">
					<span class="material-icons">add</span>
					<xsl:value-of select="$label"/>
				</button>
			</div>
			<div class="record-list">
				<xsl:choose>
					<xsl:when test="count($nodes)">
						<xsl:apply-templates select="$nodes"/>
					</xsl:when>
					<xsl:otherwise>
						<div class="empty">Aún no hay registros en esta sección.</div>
					</xsl:otherwise>
				</xsl:choose>
			</div>
			</xsl:otherwise>
			</xsl:choose>
		</section>
	</xsl:template>

	<!-- Los registros solo eligen su esquema; cada Campo decide su componente en mode=input. -->
	<xsl:template match="Contacto">
		<xsl:call-template name="record">
			<xsl:with-param name="type">contacto</xsl:with-param>
			<xsl:with-param name="fields" select="$root/Configuracion/Campos[@grupo='contacto']/Campo"/>
		</xsl:call-template>
	</xsl:template>
	<xsl:template match="Residente">
		<xsl:call-template name="record">
			<xsl:with-param name="type">residente</xsl:with-param>
			<xsl:with-param name="fields" select="$root/Configuracion/Campos[@grupo='residente']/Campo"/>
		</xsl:call-template>
	</xsl:template>
	<xsl:template match="Mascota">
		<xsl:call-template name="record">
			<xsl:with-param name="type">mascota</xsl:with-param>
			<xsl:with-param name="fields" select="$root/Configuracion/Campos[@grupo='mascota']/Campo"/>
		</xsl:call-template>
	</xsl:template>
	<xsl:template match="Vehiculo">
		<xsl:call-template name="record">
			<xsl:with-param name="type">vehiculo</xsl:with-param>
			<xsl:with-param name="fields" select="$root/Configuracion/Campos[@grupo='vehiculo']/Campo"/>
		</xsl:call-template>
	</xsl:template>
	<xsl:template name="record">
		<xsl:param name="type"/>
		<xsl:param name="fields"/>
		<xsl:variable name="record" select="."/>
		<div class="record" data-record-id="{@id}">
			<div class="record-head">
				<div class="record-title">
					<strong>
						<xsl:value-of select="@nombre|@placas"/>
					</strong>
					<span class="record-id">
						<xsl:value-of select="@id"/>
					</span>
				</div>
				<button type="button" class="btn danger" data-remove="{$type}" xo-scope="{@xo:id}">
					<span class="material-icons">delete</span>Quitar
				</button>
			</div>
			<div class="fields">
				<xsl:apply-templates select="$fields" mode="input">
					<xsl:with-param name="record" select="$record"/>
				</xsl:apply-templates>
			</div>
			<xsl:if test="$type='contacto' and $root/Domicilio/@uid">
				<div class="d-flex flex-wrap gap-2">
					<button type="button" class="btn" data-acceso="nuevo" xo-scope="{@xo:id}">Crear QR de acceso</button>
					<button type="button" class="btn" data-acceso="consulta" xo-scope="{@xo:id}">Vincular foto a un QR existente</button>
				</div>
				<small>Revisa la vigencia y los lectores antes de sincronizar. La foto requiere autorización por separado.</small>
			</xsl:if>
		</div>
	</xsl:template>

	<!-- Campo simple: text, tel, email y date usan el mismo componente parametrizado. -->
	<xsl:template match="Campo[@tipo='text' or @tipo='tel' or @tipo='email' or @tipo='date']" mode="input">
		<xsl:param name="record" select="/.."/>
		<xsl:variable name="attribute" select="@atributo"/>
		<xsl:variable name="nodeName" select="@nodo"/>
		<xsl:variable name="target" select="$record | $root/*[name()=$nodeName]"/>
		<div>
			<xsl:attribute name="class">
				field<xsl:if test="@ancho='full'"> full</xsl:if>
			</xsl:attribute>
			<xsl:call-template name="field-label"/>
			<input type="{@tipo}" xo-scope="{$target/@xo:id}" xo-slot="{@atributo}" value="{$target/@*[name()=$attribute]}">
				<xsl:if test="@requerido='1'">
					<xsl:attribute name="required">required</xsl:attribute>
				</xsl:if>
			</input>
			<xsl:call-template name="field-help"/>
		</div>
	</xsl:template>

	<!-- Los select se alimentan exclusivamente de Configuracion/Catalogos. -->
	<xsl:template match="Campo[@tipo='catalogo']" mode="input">
		<xsl:param name="record" select="/.."/>
		<xsl:variable name="catalog" select="@catalogo"/>
		<xsl:variable name="attribute" select="@atributo"/>
		<xsl:variable name="nodeName" select="@nodo"/>
		<xsl:variable name="target" select="$record | $root/*[name()=$nodeName]"/>
		<xsl:variable name="currentValue" select="$target/@*[name()=$attribute]"/>
		<div>
			<xsl:attribute name="class">
				field<xsl:if test="@ancho='full'"> full</xsl:if>
			</xsl:attribute>
			<xsl:call-template name="field-label"/>
			<select xo-scope="{$target/@xo:id}" xo-slot="{@atributo}">
				<xsl:for-each select="$root/Configuracion/Catalogos/Catalogo[@id=$catalog]/Opcion">
					<option value="{@valor}">
						<xsl:if test="@valor=$currentValue">
							<xsl:attribute name="selected">selected</xsl:attribute>
						</xsl:if>
						<xsl:value-of select="@valor"/>
					</option>
				</xsl:for-each>
			</select>
		</div>
	</xsl:template>

	<!-- Relaciones: las opciones provienen de los nodos de negocio del XML. -->
	<xsl:template match="Campo[@tipo='relacion']" mode="input">
		<xsl:param name="record"/>
		<xsl:variable name="attribute" select="@atributo"/>
		<xsl:variable name="currentValue" select="$record/@*[name()=$attribute]"/>
		<div>
			<xsl:attribute name="class">
				field<xsl:if test="@ancho='full'"> full</xsl:if>
			</xsl:attribute>
			<xsl:call-template name="field-label"/>
			<select xo-scope="{$record/@xo:id}" xo-slot="{@atributo}">
				<option value="">Selecciona</option>
				<xsl:choose>
					<xsl:when test="@relacion='Residentes/Residente'">
						<xsl:for-each select="$root/Residentes/Residente">
							<option value="{@id}">
								<xsl:if test="@id=$currentValue">
									<xsl:attribute name="selected">selected</xsl:attribute>
								</xsl:if>
								<xsl:value-of select="@nombre"/>
							</option>
						</xsl:for-each>
					</xsl:when>
					<xsl:when test="@relacion='Contactos/Contacto'">
						<xsl:for-each select="$root/Contactos/Contacto">
							<option value="{@id}">
								<xsl:if test="@id=$currentValue">
									<xsl:attribute name="selected">selected</xsl:attribute>
								</xsl:if>
								<xsl:value-of select="@nombre"/>
							</option>
						</xsl:for-each>
					</xsl:when>
				</xsl:choose>
			</select>
		</div>
	</xsl:template>

	<xsl:template match="Campo[@tipo='textarea']" mode="input">
		<xsl:variable name="nodeName" select="@nodo"/>
		<xsl:variable name="attribute" select="@atributo"/>
		<xsl:variable name="target" select="$root/*[name()=$nodeName]"/>
		<div>
			<xsl:attribute name="class">
				field<xsl:if test="@ancho='full'"> full</xsl:if>
			</xsl:attribute>
			<xsl:call-template name="field-label"/>
			<textarea xo-scope="{$target/@xo:id}" xo-slot="{@atributo}">
				<xsl:value-of select="$target/@*[name()=$attribute]"/>
			</textarea>
			<xsl:call-template name="field-help"/>
		</div>
	</xsl:template>
	<xsl:template match="Campo[@tipo='foto']" mode="input">
		<xsl:param name="record"/>
		<div class="photo-field">
			<label>
				<xsl:value-of select="@etiqueta"/>
			</label>
			<div class="photo-box">
				<xsl:choose>
					<xsl:when test="string-length($record/@foto)&gt;0">
						<img class="photo-preview" src="{$record/@foto}" alt="Vista previa"/>
					</xsl:when>
					<xsl:otherwise>
						<div class="photo-placeholder">
							<span class="material-icons">add_a_photo</span>
						</div>
					</xsl:otherwise>
				</xsl:choose>
				<div class="photo-copy">
					<strong>
						<xsl:value-of select="@etiqueta"/>
					</strong>
					<span>JPG o PNG, máximo 5 MB</span>
					<label class="upload">
						<span class="material-icons">upload</span>
						<xsl:choose>
							<xsl:when test="string-length($record/@foto)&gt;0">Cambiar foto</xsl:when>
							<xsl:otherwise>Subir foto</xsl:otherwise>
						</xsl:choose>
						<input type="file" accept="image/*" data-photo="1" xo-scope="{$record/@xo:id}"/>
					</label>
				</div>
			</div>
		</div>
	</xsl:template>
	<xsl:template name="field-label">
		<label>
			<xsl:if test="@requerido='1'">
				<xsl:attribute name="class">required</xsl:attribute>
			</xsl:if>
			<xsl:value-of select="@etiqueta"/>
		</label>
	</xsl:template>
	<xsl:template name="field-help">
		<xsl:if test="@ayuda">
			<p class="hint">
				<xsl:value-of select="@ayuda"/>
			</p>
		</xsl:if>
	</xsl:template>
</xsl:stylesheet>
