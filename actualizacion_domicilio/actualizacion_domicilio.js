(function () {
	"use strict";
	var storageKey = "neibora.actualizacionDomicilio.ejemplo.xover";
	var activeTab = "domicilio";
	var recordTypes = {
		contacto: { parent: "Contactos", element: "Contacto", prefix: "CON", group: "contacto", title: "Nuevo contacto" },
		residente: { parent: "Residentes", element: "Residente", prefix: "RES", group: "residente", title: "Nuevo residente" },
		mascota: { parent: "Mascotas", element: "Mascota", prefix: "MAS", group: "mascota", title: "Nueva mascota" },
		vehiculo: { parent: "Vehiculos", element: "Vehiculo", prefix: "VEH", group: "vehiculo", title: "" }
	};

	function source() {
		if (document.querySelector('#mis-viviendas #domicilio-form')) return xo.stores['#vista-domicilios'].document;
        return window.xo && (xo.stores?.seed?.document || xo.sources?.seed);
	}

	function refreshForm() {
        const target = document.querySelector('#mis-viviendas .detalle-domicilio');
        if (target?.querySelector('#domicilio-form')) {
            return xo.stores['#vista-domicilios'].render({target, href:'actualizacion_domicilio.xslt'});
        }
    }

    function showTab(name) {
		activeTab = name || activeTab;
		document.documentElement.dataset.domicilioTab = activeTab;
	}

	function nextId(documentNode, prefix, elementName) {
		var max = 0;
		Array.from(documentNode.getElementsByTagName(elementName)).forEach(function (node) {
			max = Math.max(max, parseInt((node.getAttribute("id") || "").split("-")[1], 10) || 0);
		});
		return prefix + "-" + String(max + 1).padStart(3, "0");
	}

	function defaultValue(documentNode, field) {
		if (field.getAttribute("tipo") !== "catalogo") return "";
		var catalogId = field.getAttribute("catalogo");
		var catalog = Array.from(documentNode.getElementsByTagName("Catalogo")).find(function (node) { return node.getAttribute("id") === catalogId; });
		var option = catalog && catalog.getElementsByTagName("Opcion")[0];
		return option ? option.getAttribute("valor") : "";
	}

	function addRecord(typeName) {
		var documentNode = source();
		var config = recordTypes[typeName];
		if (!documentNode || !config) return;
		var parent = documentNode.getElementsByTagName(config.parent)[0];
		var record = documentNode.createElement(config.element);
		record.setAttribute("id", nextId(documentNode, config.prefix, config.element));
		var fields = Array.from(documentNode.getElementsByTagName("Campos")).find(function (node) { return node.getAttribute("grupo") === config.group; });
		Array.from(fields ? fields.getElementsByTagName("Campo") : []).forEach(function (field) {
			var attribute = field.getAttribute("atributo");
			if (attribute) record.setAttribute(attribute, defaultValue(documentNode, field));
		});
		if (record.hasAttribute("nombre")) record.setAttribute("nombre", config.title);
		parent.appendChild(record);
        refreshForm();
		activeTab = typeName === "contacto" ? "contactos" : typeName === "residente" ? "residentes" : typeName === "mascota" ? "mascotas" : "vehiculos";
	}

	function nodeByScope(scope) {
		var documentNode = source();
		if (!documentNode || !scope) return null;
		return Array.from(documentNode.getElementsByTagName("*")).find(function (node) {
			return node.getAttributeNS("http://panax.io/xover", "id") === scope || node.getAttribute("xo:id") === scope;
		}) || null;
	}

	function removeRecord(button) {
		var record = nodeByScope(button.getAttribute("xo-scope"));
		if (record) { record.remove(); refreshForm(); }
	}

	function loadPhoto(input) {
		var file = input.files && input.files[0];
		var scope = input.getAttribute("xo-scope");
		if (!file) return;
		if (!['image/jpeg','image/png'].includes(file.type) || file.size > 5 * 1024 * 1024) {
			alert("Selecciona una imagen JPG o PNG de máximo 5 MB.");
			input.value = "";
			return;
		}
		var reader = new FileReader();
		reader.onload = function () {
			var record = nodeByScope(scope);
			if (record) { record.setAttribute("foto", reader.result); refreshForm(); }
		};
		reader.readAsDataURL(file);
	}

	function cleanDocument() {
		var documentNode = source();
		var clone = documentNode.cloneNode(true);
		Array.from(clone.getElementsByTagName("*")).forEach(function (node) {
			Array.from(node.attributes).forEach(function (attribute) {
				if (attribute.namespaceURI === "http://panax.io/xover" || attribute.name.indexOf("xo:") === 0) node.removeAttributeNode(attribute);
			});
		});
		clone.documentElement.setAttribute("actualizado", new Date().toISOString());
		return clone;
	}

	function serialize() {
		return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(cleanDocument().documentElement);
	}

	function validate() {
		var invalid = Array.from(document.querySelectorAll("#domicilio-form [required]")).filter(function (field) {
			var valid = Boolean(field.value.trim()) && field.checkValidity();
			field.classList.toggle("invalid", !valid);
			return !valid;
		});
		if (invalid.length) {
			var panel = invalid[0].closest("[data-panel]");
			if (panel) showTab(panel.dataset.panel);
			invalid[0].focus();
		}
		return !invalid.length;
	}

	window.actualizacionDomicilio = {
		save: async function () {
			if (!validate()) return;
			var xml = serialize();
			if (document.querySelector('#mis-viviendas #domicilio-form')) return;
            localStorage.setItem(storageKey, xml);
			var state = document.getElementById("save-state");
			if (state) state.textContent = "Cambios guardados en este dispositivo";
		},
		download: function () {
			var link = document.createElement("a");
			link.href = URL.createObjectURL(new Blob([serialize()], { type: "application/xml;charset=utf-8" }));
			link.download = "actualizacion_domicilio.xml";
			link.click();
			URL.revokeObjectURL(link.href);
		}
	};

	document.addEventListener("click", function (event) {
		var access = event.target.closest('[data-acceso]');
		if (access) {
			event.preventDefault();event.stopImmediatePropagation();
			var record = nodeByScope(access.getAttribute('xo-scope'));
			var unit = source().querySelector('ActualizacionDomicilio > Domicilio');
			if (!record || !unit) return alert("No se pudo identificar el contacto. Vuelve a abrir la ficha.");
			const attributes = node => Object.fromEntries(Array.from(node.attributes, a => [a.name,a.value]));
			window.abrirAccesoContacto(attributes(unit),attributes(record),access.dataset.acceso==='consulta');
			return;
		}
	},true);
	document.addEventListener("click", function (event) {
		var tab = event.target.closest("[data-tab]");
		var add = event.target.closest("[data-add]");
		var remove = event.target.closest("[data-remove]");		if (tab) showTab(tab.dataset.tab);
		else if (add) addRecord(add.dataset.add);
		else if (remove) removeRecord(remove);
	});
	document.addEventListener("change", function (event) {
		if (event.target.matches("input[type=file][data-photo]")) loadPhoto(event.target);
	});
}());
