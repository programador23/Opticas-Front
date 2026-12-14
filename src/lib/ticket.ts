/**
 * Impresion del ticket de una venta.
 *
 * <p>El ticket lo dibuja el backend como imagen monocroma a la resolucion del
 * cabezal (203 dpi) y aca solo se manda a la termica. El navegador no compone
 * nada: eso es lo que garantiza que el timbre electronico (PDF417) se imprima
 * nitido.
 *
 * <h2>Por que no se arma en HTML</h2>
 *
 * <p>El ticket se generaba como HTML y se imprimia con {@code window.print()}.
 * Ese camino no se puede controlar: el navegador ubica cada elemento en una
 * coordenada fraccionaria de punto del cabezal y antialiasa los bordes. En el
 * PDF417, que es una rejilla de modulos de un punto, eso alcanza para destruir
 * el codigo: medido en Chromium a 203 dpi, el timbre salia con 41,8% de
 * pixeles grises.
 *
 * <h2>Por que una imagen y no un PDF</h2>
 *
 * <p>Un PDF vectorial resolveria el antialias, pero no se puede imprimir desde
 * la web: el visor de PDF de Chrome ignora {@code window.print()}, tanto en un
 * iframe como en una ventana abierta con {@code window.open}. Verificado en
 * Chromium: {@code contentWindow.print()} responde sin error y el evento
 * {@code beforeprint} nunca se dispara.
 *
 * <p>Una imagen si se imprime, porque forma parte del documento normal. Como el
 * backend ya la entrega a 1:1 con los puntos del cabezal, el navegador solo
 * tiene que copiarla sin reescalarla.
 */

import { descargar } from '../services/clienteHttp'

/** Id del contenedor donde se monta la hoja para imprimir. */
const ID_HOJA = 'ticket-impresion'

/** Ancho del area imprimible del driver POS-80, en milimetros. */
const ANCHO_MM = 72

/**
 * Altos de hoja que declara el driver de la termica, en milimetros.
 *
 * <p>Tiene que coincidir con un papel que el driver conozca. El driver POS-80
 * solo declara 210, 297 y 3276 mm. Si se le pide un alto que no esta en esa
 * lista, Windows no rechaza el trabajo: imprime con el papel por defecto, que
 * es el rollo de 3276 mm, y la termica bota metros de papel en blanco.
 */
const ALTOS_HOJA_MM = [210, 297] as const

/**
 * Impresion del ticket.
 *
 * <p>La imagen se monta fuera de pantalla y {@code @media print} oculta el
 * resto de la aplicacion, asi que la hoja sale solo con el ticket. Se imprime
 * desde el documento principal y no desde un iframe: con
 * {@code --kiosk-printing} Chrome ignora el {@code print()} de un iframe
 * oculto y no manda nada a la impresora.
 *
 * @param ordenId     venta a imprimir
 * @param documentoId boleta emitida, o {@code null} para el comprobante no
 *                    fiscal. Sin documento el ticket no lleva timbre, porque
 *                    el TED solo existe despues de emitir ante el SII.
 */
export const imprimirTicket = async (
  ordenId: number,
  documentoId?: number | null,
): Promise<void> => {
  const imagen = await cargarImagen(ordenId, documentoId)
  await imprimirImagen(imagen)
}

/**
 * Descarga el PNG del ticket y espera a que el navegador lo tenga listo.
 *
 * <p>Se baja como blob y no se apunta el {@code src} al endpoint: la ruta
 * exige el token en la cabecera {@code Authorization}, que un {@code <img>}
 * no envia. Con el blob en memoria la imagen queda autenticada y ademas no
 * depende de la red al momento de imprimir.
 */
const cargarImagen = async (
  ordenId: number,
  documentoId?: number | null,
): Promise<HTMLImageElement> => {
  const { blob } = await descargar(
    `/api/ordenes/${ordenId}/ticket.png`,
    documentoId == null ? undefined : { documentoId },
  )
  if (blob.type !== 'image/png') {
    throw new Error('El servidor no devolvio el ticket')
  }
  const url = URL.createObjectURL(blob)
  try {
    return await decodificar(url)
  } finally {
    // La imagen ya tiene sus pixeles en memoria; se puede liberar la URL.
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }
}

const decodificar = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolver, rechazar) => {
    const elemento = new Image()
    elemento.onload = () => resolver(elemento)
    elemento.onerror = () =>
      rechazar(new Error('No fue posible preparar el ticket para imprimir'))
    elemento.src = url
  })

/**
 * Monta la imagen y lanza el dialogo de impresion.
 *
 * <p>El alto de la hoja se fija a un papel que el driver conozca (ver
 * {@link ALTOS_HOJA_MM}) y no al alto medido del ticket: al pedir un alto que
 * el driver no tiene en su lista, Windows imprime con su papel por defecto.
 */
const imprimirImagen = (imagen: HTMLImageElement): Promise<void> =>
  new Promise((resolver, rechazar) => {
    document.getElementById(ID_HOJA)?.remove()

    const hoja = document.createElement('div')
    hoja.id = ID_HOJA
    hoja.setAttribute('aria-hidden', 'true')

    // El PNG ya viene a 1:1 con los puntos del cabezal. El tamaño se declara
    // en milimetros y no con los atributos width/height: esos atributos se
    // interpretan en px CSS, asi que 72 "unidades" darian 19 mm en vez de
    // 72 mm y el ticket saldria a un cuarto de su tamaño real.
    //
    // Ademas se deriva de los pixeles y no de 72 mm exactos: 575 px a 203 dpi
    // son 71,95 mm. Declarar 72 mm forzaria al navegador a reescalar la imagen
    // 0,2% y cada modulo del timbre caeria entre dos puntos del cabezal.
    const anchoMm = (imagen.naturalWidth * 25.4) / 203
    const altoMm = (imagen.naturalHeight * 25.4) / 203
    const figura = document.createElement('img')
    figura.src = imagen.src
    figura.alt = 'Ticket'
    figura.style.cssText =
      `display:block;width:${anchoMm.toFixed(2)}mm;height:${altoMm.toFixed(2)}mm;` +
      'image-rendering:pixelated'
    hoja.appendChild(figura)

    const estilos = document.createElement('style')
    estilos.textContent = cssTicket()

    const pagina = document.createElement('style')
    pagina.textContent = cssImpresion(anchoMm, altoHojaPara(altoMm))

    document.head.append(estilos, pagina)
    document.body.appendChild(hoja)

    let limpiado = false
    const limpiar = () => {
      if (limpiado) return
      limpiado = true
      window.removeEventListener('afterprint', limpiar)
      hoja.remove()
      estilos.remove()
      pagina.remove()
    }

    // El dialogo de impresion lee el DOM mientras esta abierto: si la hoja se
    // desmonta antes, la impresion sale en blanco. Por eso se limpia al cerrar
    // el dialogo y no por tiempo.
    window.addEventListener('afterprint', limpiar)

    // Un instante para que el navegador aplique los estilos y pinte la imagen.
    window.setTimeout(() => {
      try {
        window.print()
        resolver()
      } catch {
        limpiar()
        rechazar(new Error('El navegador bloqueo la impresion'))
      }
    }, 300)
  })

/**
 * Alto de hoja a usar para un ticket de {@code altoTicketMm} milimetros.
 *
 * <p>Se toma el papel mas chico que lo contenga, para no gastar papel de mas.
 * Si el ticket no cabe en ninguno (una boleta con decenas de items), se usa el
 * mayor: la termica corta donde termina el contenido.
 */
const altoHojaPara = (altoTicketMm: number): number => {
  const elegido = ALTOS_HOJA_MM.find((alto) => alto >= altoTicketMm)
  return elegido ?? ALTOS_HOJA_MM[ALTOS_HOJA_MM.length - 1]
}

/** Estilos de la hoja, acotados al contenedor. */
const cssTicket = (): string => `
  #${ID_HOJA} {
    position: fixed;
    left: -10000px;
    top: 0;
    margin: 0;
    padding: 0;
    background: #fff;
  }
  #${ID_HOJA} img { display: block; }
`

/**
 * Reglas de pagina para la termica.
 *
 * <p>No sirve {@code size: 72mm auto}: Chrome no lo acepta y usa Carta (216 mm
 * de ancho), con lo que la termica imprime el contenido reducido a un tercio.
 *
 * <p>Se oculta {@code #root} por nombre y no con {@code body > *:not(...)}: la
 * aplicacion vive dentro de ese contenedor, y si el navegador no aplica el
 * selector por especificidad, la hoja sale con la interfaz en vez del ticket.
 */
const cssImpresion = (anchoContenidoMm: number, altoHojaMm: number): string => `
  @page { size: ${ANCHO_MM}mm ${altoHojaMm}mm; margin: 0; }
  @media print {
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      background: #fff !important;
      width: ${ANCHO_MM}mm !important;
      min-width: 0 !important;
      height: auto !important;
      overflow: visible !important;
    }
    body > *:not(#${ID_HOJA}) { display: none !important; }
    #root { display: none !important; }
    #${ID_HOJA} {
      position: static !important;
      left: auto !important;
      top: auto !important;
      display: block !important;
      visibility: visible !important;
      width: ${anchoContenidoMm.toFixed(2)}mm !important;
      margin: 0 !important;
    }
  }
`

const CLAVE_IMPRESION_AUTOMATICA = 'optica.impresion-automatica'

/**
 * Preferencia del equipo, no de la optica: cada caja puede tener o no una
 * termica conectada. Se guarda en localStorage para que sobreviva al cierre
 * de sesion y no dependa de la configuracion tributaria del SII.
 *
 * <p>Si el equipo nunca guardo una preferencia, queda apagada: una cuenta
 * nueva no imprime nada hasta que el dueno active la boleta o el comprobante
 * y el interruptor de Ajustes se encienda solo al haber un documento activo.
 */
export const impresionAutomaticaActiva = (): boolean =>
  localStorage.getItem(CLAVE_IMPRESION_AUTOMATICA) === 'true'

export const guardarImpresionAutomatica = (activa: boolean): void => {
  localStorage.setItem(CLAVE_IMPRESION_AUTOMATICA, String(activa))
}
