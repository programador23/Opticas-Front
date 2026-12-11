import { descargar, solicitar, solicitarLista } from './clienteHttp'
import type {
  CostosOrden,
  EstadoOrden,
  ItemSolicitud,
  Orden,
  Pagina,
  PagoSolicitud,
  Producto,
  Receta,
  RecetaSolicitud,
  ReporteMargenes,
  ReporteMensual,
  ResumenCaja,
  SolicitudOrden,
  TipoProducto,
} from '../lib/tipos'

export const productosDisponibles = (tipo: TipoProducto) =>
  solicitarLista<Producto>('/api/productos/disponibles', { tipo })

export const buscarProductos = (tipo?: TipoProducto, texto?: string, pagina = 0, tamano = 50) =>
  solicitar<Pagina<Producto>>('/api/productos', { tipo, texto, pagina, tamano })

export const productosStockBajo = () => solicitarLista<Producto>('/api/productos/stock-bajo')

export const guardarProducto = (
  id: number | null,
  cuerpo: {
    sku?: string
    tipo: TipoProducto
    marca?: string
    modelo?: string
    color?: string
    material?: string
    tipoCristal?: string
    tratamientos?: string
    precioVentaClp: number
    costoClp: number
    stockActual: number
    stockMinimo: number
    activo: boolean
  },
) =>
  id
    ? solicitar<Producto>(`/api/productos/${id}`, undefined, { metodo: 'PUT', cuerpo })
    : solicitar<Producto>('/api/productos', undefined, { metodo: 'POST', cuerpo })

export const cotizarOrden = (solicitud: SolicitudOrden) =>
  solicitar<Orden>('/api/ordenes/cotizacion', undefined, { metodo: 'POST', cuerpo: solicitud })

export const confirmarOrden = (solicitud: SolicitudOrden) =>
  solicitar<Orden>('/api/ordenes/confirmar', undefined, { metodo: 'POST', cuerpo: solicitud })

export const listarOrdenes = (estado?: EstadoOrden, texto?: string, pagina = 0, tamano = 50) =>
  solicitar<Pagina<Orden>>('/api/ordenes', { estado, texto, pagina, tamano })

export const tableroTaller = () => solicitarLista<Orden>('/api/ordenes/tablero')

/**
 * Ventas y abonos: historico de ordenes confirmadas con su estado de pago.
 * `soloConSaldo` deja unicamente las que aun esperan pago.
 */
export const listarVentas = (
  texto?: string,
  soloConSaldo = false,
  pagina = 0,
  tamano = 20,
) =>
  solicitar<Pagina<Orden>>('/api/ordenes/ventas', {
    texto,
    soloConSaldo,
    pagina,
    tamano,
  })

export const obtenerOrden = (id: number) => solicitar<Orden>(`/api/ordenes/${id}`)

export const cambiarEstadoOrden = (id: number, estado: EstadoOrden) =>
  solicitar<Orden>(`/api/ordenes/${id}/estado`, undefined, {
    metodo: 'PATCH',
    cuerpo: { estado },
  })

export const registrarPago = (id: number, pago: PagoSolicitud) =>
  solicitar<Orden>(`/api/ordenes/${id}/pagos`, undefined, { metodo: 'POST', cuerpo: pago })

export const libroRecetas = (filtros: {
  folio?: number | null
  texto?: string
  estado?: string
  desde?: string
  hasta?: string
  pagina?: number
  tamano?: number
}) => solicitar<Pagina<Receta>>('/api/libro-recetas', filtros)

export const anularReceta = (id: number, motivo: string) =>
  solicitar<Receta>(`/api/libro-recetas/${id}/anular`, undefined, {
    metodo: 'PATCH',
    cuerpo: { motivo },
  })

/** Emite una receta con folio. El tecnologo emite a su propio nombre. */
export const emitirReceta = (datos: RecetaSolicitud) =>
  solicitar<Receta>('/api/libro-recetas', undefined, { metodo: 'POST', cuerpo: datos })

export const exportarLibroRecetas = (
  formato: 'pdf' | 'excel',
  filtros: { folio?: number | null; texto?: string; estado?: string; desde?: string; hasta?: string },
) => descargar('/api/libro-recetas/exportar', { formato, ...filtros })

export const resumenCaja = (filtros: { fecha?: string; desde?: string; hasta?: string }) =>
  solicitar<ResumenCaja>('/api/caja/resumen', filtros)

export const reporteMargenes = (desde?: string, hasta?: string) =>
  solicitar<ReporteMargenes>('/api/reportes/margenes', { desde, hasta })

export const reporteMensual = (anio?: number) =>
  solicitar<ReporteMensual>('/api/reportes/mensual', { anio })

export const obtenerCostosOrden = (id: number) =>
  solicitar<CostosOrden>(`/api/reportes/ordenes/${id}/costos`)

export const actualizarCostosOrden = (
  id: number,
  items: { id: number; costoAnteriorClp: number; costoUnitarioClp: number }[],
) => solicitar<CostosOrden>(`/api/reportes/ordenes/${id}/costos`, undefined, {
  metodo: 'PUT',
  cuerpo: { items },
})

export const exportarReporteMargenes = (desde?: string, hasta?: string) =>
  descargar('/api/reportes/margenes/exportar', { desde, hasta })

export const construirItems = (items: ItemSolicitud[]) => items

export const construirReceta = (receta: RecetaSolicitud) => receta
