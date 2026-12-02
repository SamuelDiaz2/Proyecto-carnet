import { jsPDF } from "jspdf";
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
// Ajusta esta ruta al archivo de tu logo (PNG o JPG)
import logoRehabilitar from "../assets/logo.png";

function cargarImagenDataURL(src) {
    return new Promise((resolve) => {
        if (!src) return resolve(null);
        if (src.startsWith("data:image/")) return resolve(src);

        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
            try {
                const canvas = document.createElement("canvas");
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0);
                resolve(canvas.toDataURL("image/png"));
            } catch {
                resolve(null);
            }
        };
        img.onerror = () => resolve(null);
        img.src = src;
    });
}

function formatearFecha(fechaISO) {
    const fecha = fechaISO ? new Date(fechaISO) : new Date();
    return fecha.toLocaleDateString("es-CO", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
    });
}

export default async function descargarConsentimientoPDF(registroConsentimiento) {
    const datos = registroConsentimiento?.datos_formulario || {};
    const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "letter", // 215.9 x 279.4 mm
    });

    const margenIzq = 20;
    const anchoPagina = doc.internal.pageSize.getWidth();
    const anchoUtil = anchoPagina - margenIzq * 2;
    let y = 15;

    // 1. Fecha superior derecha
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    doc.text(
        `Fecha: ${formatearFecha(datos.fecha || registroConsentimiento?.created_at)}`,
        anchoPagina - margenIzq,
        y,
        { align: "right" }
    );

    // 2. Encabezado con Logo + Nombre de la empresa
    y += 4;
    const logoBase64 = await cargarImagenDataURL(logoRehabilitar);
    if (logoBase64) {
        doc.addImage(logoBase64, "PNG", margenIzq, y, 22, 22);
    }

    const xTextoHeader = logoBase64 ? margenIzq + 26 : margenIzq;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.setTextColor(0, 86, 210);
    doc.text("REHABILITAR-C", xTextoHeader, y + 9);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(4, 176, 70);
    doc.text("VEN Y RENACE CON NOSOTROS", xTextoHeader, y + 14.5);

    y += 27;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.4);
    doc.line(margenIzq, y, anchoPagina - margenIzq, y);

    // 3. Título del documento
    y += 8;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(
        "CONSENTIMIENTO INFORMADO",
        anchoPagina / 2,
        y,
        { align: "center" }
    );

    // 4. Cuerpo legal con datos diligenciados
    y += 9;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.6);
    doc.setTextColor(30, 41, 59);

    const calidadTexto =
        datos.calidad_firmante === "acudiente"
            ? `acudiente del paciente ${datos.paciente_nombre || ""} (C.C. ${datos.paciente_cedula || ""})`
            : "paciente";

    const parrafo1 =
        `Yo, ${datos.firmante_nombre || "____________________"}, identificado(a) con número de C.C. ` +
        `${datos.firmante_cedula || "____________"} de ${datos.lugar_expedicion || "________"}, ` +
        `en mi calidad de ${calidadTexto}, autorizo a la empresa REHABILITAR-C para llevar a cabo ` +
        `el proceso de evaluación y he sido informado del tratamiento que se implementará, utilizando ` +
        `como herramientas modalidades cinéticas (Estiramientos, fortalecimiento, movilidad articular, ` +
        `movilizaciones, propiocepción, equilibrio, reeducación de la marcha, reeducación muscular y ` +
        `sensitiva) con riesgos y/o efectos secundarios como: Fatiga muscular, dolor pos terapia y ` +
        `caídas; y modalidades terapéuticas (electroterapia, ultrasonido, masaje, crioterapia y ` +
        `termoterapia) con riesgos y/o efectos secundarios como: quemaduras, hematomas, eritemas y ` +
        `alergias. Los beneficios de estas modalidades son: acelera el metabolismo, promueve procesos ` +
        `curativos, disminuir espasmos, mejorar circulación linfática y sanguínea, facilita transporte ` +
        `de oxígeno, relaja músculos tensos, controlar el dolor, recuperación funcional y mejora la movilidad.`;

    const lineasP1 = doc.splitTextToSize(parrafo1, anchoUtil);
    doc.text(lineasP1, margenIzq, y, { align: "justify", maxWidth: anchoUtil });
    y += lineasP1.length * 4.5 + 3.5;

    const parrafo2 =
        "En dichos procesos puede llegar a ser necesario que el paciente se encuentre en ropa interior " +
        "tanto en la examinación, evaluación y tratamiento teniendo en cuenta el diagnóstico.";
    const lineasP2 = doc.splitTextToSize(parrafo2, anchoUtil);
    doc.text(lineasP2, margenIzq, y, { align: "justify", maxWidth: anchoUtil });
    y += lineasP2.length * 4.5 + 3.5;

    const parrafo3 =
        `He comprendido las explicaciones que el/la terapeuta ${datos.terapeuta_nombre || "____________________"}, ` +
        `identificado(a) con C.C. ${datos.terapeuta_cedula || "____________"}. La cual me ha aclarado todas ` +
        `las dudas y preguntas que le he planteado.`;
    const lineasP3 = doc.splitTextToSize(parrafo3, anchoUtil);
    doc.text(lineasP3, margenIzq, y, { align: "justify", maxWidth: anchoUtil });
    y += lineasP3.length * 4.5 + 3.5;

    const parrafo4 =
        "Al firmar este documento reconozco que el profesional me ha explicado la naturaleza y el " +
        "propósito del procedimiento dentro del cual está revisar la posibilidad y/o viabilidad de " +
        "intervenir al usuario con el método inicialmente mencionado, revisar los beneficios y los " +
        "posibles riesgos. También se me ha informado el derecho a rechazar o abandonar la sesión en " +
        "cualquier momento. La presente autorización, la expido en forma libre y asimismo manifiesto " +
        "que he comprendido la información aquí registrada por lo tanto marque una X en AUTORIZO. " +
        "Si usted NO desea que se realice el tratamiento es también un derecho que deba respetarse, " +
        "por lo tanto, firme como constancia de su decisión, así, marque una X en NO AUTORIZO la " +
        "realización del procedimiento, renuncio a sus beneficios y haciéndome responsable de las " +
        "posibles complicaciones de la no ejecución:";
    const lineasP4 = doc.splitTextToSize(parrafo4, anchoUtil);
    doc.text(lineasP4, margenIzq, y, { align: "justify", maxWidth: anchoUtil });
    y += lineasP4.length * 4.5 + 6;

    // 5. Casillas Autorizo / No autorizo
    const esAutorizo = datos.decision === "autorizo";
    const esNoAutorizo = datos.decision === "no_autorizo";

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.5);

    // Casilla Autorizo
    const xAutorizo = margenIzq + 28;
    doc.text("Autorizo", xAutorizo, y);
    doc.rect(xAutorizo + 18, y - 4.2, 5.5, 5.5);
    if (esAutorizo) {
        doc.text("X", xAutorizo + 19.5, y);
    }

    // Casilla No autorizo
    const xNoAutorizo = anchoPagina / 2 + 12;
    doc.text("No autorizo", xNoAutorizo, y);
    doc.rect(xNoAutorizo + 23, y - 4.2, 5.5, 5.5);
    if (esNoAutorizo) {
        doc.text("X", xNoAutorizo + 24.5, y);
    }

    // 6. Firmas (Paciente a la izquierda, Terapeuta a la derecha)
    y += 10;
    const anchoFirma = 72;
    const altoFirma = 22;
    const xFirmaIzq = margenIzq + 4;
    const xFirmaDer = anchoPagina - margenIzq - anchoFirma - 4;

    const firmaPacBase64 = await cargarImagenDataURL(datos.firma_paciente);
    const firmaTerBase64 = await cargarImagenDataURL(datos.firma_terapeuta);

    if (firmaPacBase64) {
        doc.addImage(firmaPacBase64, "PNG", xFirmaIzq + 6, y, anchoFirma - 12, altoFirma);
    }
    if (firmaTerBase64) {
        doc.addImage(firmaTerBase64, "PNG", xFirmaDer + 6, y, anchoFirma - 12, altoFirma);
    }

    y += altoFirma + 2;
    doc.setDrawColor(71, 85, 105);
    doc.setLineWidth(0.4);
    doc.line(xFirmaIzq, y, xFirmaIzq + anchoFirma, y);
    doc.line(xFirmaDer, y, xFirmaDer + anchoFirma, y);

    y += 4.5;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text("Firma del paciente y/o acudiente", xFirmaIzq + anchoFirma / 2, y, {
        align: "center",
    });
    doc.text("Firma y sello terapeuta", xFirmaDer + anchoFirma / 2, y, {
        align: "center",
    });

    y += 4.5;
    doc.setFont("helvetica", "normal");
    doc.text(`C.C. ${datos.firmante_cedula || ""}`, xFirmaIzq + anchoFirma / 2, y, {
        align: "center",
    });
    doc.text(`C.C. ${datos.terapeuta_cedula || ""}`, xFirmaDer + anchoFirma / 2, y, {
        align: "center",
    });

    // 7. Pie de página institucional
    const yFooter = 250;
    doc.setDrawColor(203, 213, 225);
    doc.line(margenIzq, yFooter - 4, anchoPagina - margenIzq, yFooter - 4);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text("Carrera 19 # 12a-16 Funza (Cundinamarca)", anchoPagina / 2, yFooter, {
        align: "center",
    });
    doc.text("Teléfono: 3134188109 - 3197740132", anchoPagina / 2, yFooter + 4.2, {
        align: "center",
    });
    doc.text("Email: rehabilitarc365@gmail.com", anchoPagina / 2, yFooter + 8.4, {
        align: "center",
    });
    doc.setFont("helvetica", "bold");
    doc.text(`Año ${new Date().getFullYear()}`, anchoPagina / 2, yFooter + 12.6, {
        align: "center",
    });

    const nombreArchivo = `Consentimiento_${(datos.paciente_nombre || "Paciente")
        .trim()
        .replace(/\s+/g, "_")}.pdf`;

    if (Capacitor.isNativePlatform()) {
        try {
            // 1. Extraer el PDF en formato Base64 usando "doc"
            const pdfBase64 = doc.output("datauristring").split(",")[1];

            // 2. Escribir el archivo en la memoria caché del móvil
            const result = await Filesystem.writeFile({
                path: nombreArchivo,
                data: pdfBase64,
                directory: Directory.Cache,
            });

            // 3. Abrir el menú nativo para compartir/guardar el archivo
            await Share.share({
                title: "Consentimiento Informado PDF",
                text: `Consentimiento informado ${datos.paciente_nombre || ""}`,
                url: result.uri,
                dialogTitle: "Compartir o Guardar PDF",
            });
        } catch (error) {
            console.error("Error al generar PDF nativo:", error);
            alert("No se pudo generar el archivo PDF en el dispositivo.");
        }
    } else {
        // 4. Comportamiento clásico para navegadores web
        doc.save(nombreArchivo);
    }
}