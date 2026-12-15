export type Rol = 'MASTER' | 'ADMIN_OPTICA' | 'VENDEDOR' | 'TECNOLOGO'

export type EstadoOrden =
  | 'COTIZACION'
  | 'EN_LABORATORIO'
  | 'EN_BISELADO'
  | 'LISTO_PARA_ENTREGA'
  | 'ENTREGADO'
  | 'ANULADA'

export type MedioPago = 'EFECTIVO' | 'TARJETA' | 'TRANSFERENCIA'

export type TipoUso = 'LEJOS' | 'CERCA' | 'BIFOCAL' | 'MULTIFOCAL' | 'CONTACTO'

export type TipoProducto = 'ARMAZON' | 'CRISTAL_STOCK' | 'ACCESORIO' | 'LENTE_SOL'

export type TipoItemOrden =
  | 'ARMAZON'
  | 'CRISTAL_STOCK'
  | 'CRISTAL_LABORATORIO'
  | 'ACCESORIO'
  | 'LENTE_SOL'
  | 'SERVICIO'

export type EstadoCita = 'AGENDADA' | 'CONFIRMADA' | 'ATENDIDA' | 'NO_ASISTIO' | 'CANCELADA'

export interface Sesion {
  usuarioId: number
  nombre: string
  email: string
  rol: Rol
  opticaId: number | null
  opticaNombre: string | null
  opticaColor: string | null
  opticaLogoHash: string | null
  profesionalId: number | null
  sucursalId: number | null
}

export interface Optica {
  id: number
  nombre: string
  rutEmpresa: string
  rutEmpresaFormateado: string
  direccion: string
  comuna: string
  telefono: string | null
  activa: boolean
  colorMarca: string
  tieneLogo: boolean
  logoHash: string | null
  creadoEn: string
  suscripcion?: Suscripcion | null
}

/** Local fisico de una optica. La matriz se crea con la optica. */
export interface Sucursal {
  id: number
  opticaId: number
  nombre: string
  direccion: string
  comuna: string
  telefono: string | null
  esMatriz: boolean
  activa: boolean
}

export interface SolicitudSucursal {
  nombre: string
  direccion: string
  comuna: string
  telefono?: string
}

export interface SolicitudOptica {
  nombre: string
  rutEmpresa: string
  direccion: string
  comuna: string
  telefono?: string
  colorMarca: string
  administradorNombre: string
  administradorEmail: string
  administradorPassword: string
}

export interface SolicitudActualizacionOptica {
  nombre: string
  rutEmpresa: string
  direccion: string
  comuna: string
  telefono?: string
  colorMarca: string
  activa: boolean
}

export interface Usuario {
  id: number
  nombre: string
  email: string
  rol: Rol
  activo: boolean
  opticaId: number | null
  opticaNombre: string | null
  profesionalId: number | null
  profesionalNombre: string | null
  /** Sucursal donde opera. Nulo = casa matriz. */
  sucursalId: number | null
  /** Cuenta que creo la optica: no se puede eliminar. */
  administradorOriginal: boolean
  creadoEn: string
}

export type RolAsignable = 'ADMIN_OPTICA' | 'VENDEDOR' | 'TECNOLOGO'

export interface SolicitudUsuario {
  nombre: string
  email: string
  password: string
  rol: RolAsignable
  profesionalId?: number | null
  atiende?: boolean
  sucursalId?: number | null
}

export interface SolicitudActualizacionUsuario {
  nombre: string
  email: string
  rol: RolAsignable
  profesionalId?: number | null
  atiende?: boolean
  sucursalId?: number | null
  activo: boolean
}

export interface RespuestaLogin {
  token: string
  tipo: string
  expiraEnSegundos: number
  sesion: Sesion
}

export interface Plan {
  id: number
  codigo: string
  nombre: string
  descripcion: string | null
  precioMensualClp: number
  precioAnualClp: number
  /** Plan de pago unico: se cobra una vez y no vence. */
  permanente: boolean
  /** Precio unico del plan permanente. Nulo si el plan no es permanente. */
  precioPermanenteClp: number | null
  maxUsuarios?: number | null
  /** Sucursales incluidas en el plan. Nulo significa ilimitadas. */
  maxSucursales?: number | null
  /** Precio mensual por cada sucursal extra. Nulo si no se cobra. */
  precioSucursalExtraClp?: number | null
  destacado: boolean
  orden: number
  activo: boolean
  ofertaMensualClp?: number | null
  ofertaAnualClp?: number | null
  ofertaHasta?: string | null
  ofertaVigente?: boolean
}

export type TipoPromocion = 'PORCENTAJE' | 'MONTO_FIJO'

export interface Promocion {
  id: number
  codigo: string
  nombre: string
  descripcion: string | null
  planId: number | null
  tipo: TipoPromocion
  valor: number
  vigenteDesde: string
  vigenteHasta: string
  activo: boolean
  vigenteHoy: boolean
}

export interface SolicitudPlan {
  codigo: string
  nombre: string
  descripcion?: string
  precioMensualClp: number
  precioAnualClp: number
  permanente: boolean
  precioPermanenteClp?: number | null
  maxUsuarios?: number | null
  maxSucursales?: number | null
  precioSucursalExtraClp?: number | null
  destacado: boolean
  orden: number
  activo: boolean
  ofertaMensualClp?: number | null
  ofertaAnualClp?: number | null
  ofertaHasta?: string | null
}

export interface SolicitudPromocion {
  codigo: string
  nombre: string
  descripcion?: string
  planId?: number | null
  tipo: TipoPromocion
  valor: number
  vigenteDesde: string
  vigenteHasta: string
  activo: boolean
}

export interface PlanHistorial {
  id: number
  planId: number
  campo: string
  valorAnterior: string | null
  valorNuevo: string | null
  usuarioId: number | null
  creadaEn: string
}

/** PERMANENTE es un pago unico sin vencimiento. */
export type CicloSuscripcion = 'MENSUAL' | 'ANUAL' | 'PERMANENTE'

export type EstadoSuscripcion = 'PRUEBA' | 'ACTIVA' | 'VENCIDA' | 'CANCELADA'

export interface Suscripcion {
  id: number
  opticaId: number
  planCodigo: string
  planNombre: string
  ciclo: CicloSuscripcion
  estado: EstadoSuscripcion
  inicio: string
  /** Nulo en planes permanentes: la suscripcion no vence. */
  fin: string | null
  montoClp: number
  /** Nulo en planes permanentes: no hay dias por agotar. */
  diasRestantes: number | null
  vigente: boolean
}

export interface SolicitudRegistro {
  nombreOptica: string
  rutEmpresa: string
  direccion: string
  comuna: string
  telefono?: string
  colorMarca: string
  adminNombre: string
  adminEmail: string
  /** Se omite cuando el registro se hace con Google. */
  adminPassword?: string
  googleIdToken?: string
}

export interface RegistroCreado {
  opticaId: number
  nombre: string
  slug: string
  diasPrueba: number
}

export type EstadoPago = 'PENDIENTE' | 'APROBADO' | 'RECHAZADO' | 'CANCELADO' | 'EXPIRADO'

export interface Pago {
  id: number
  opticaId: number
  suscripcionId: number | null
  planCodigo: string
  planNombre: string
  ciclo: CicloSuscripcion
  montoClp: number
  descuentoClp: number
  estado: EstadoPago
  proveedor: string
  urlCheckout: string | null
  simulado: boolean
  creadoEn: string
  pagadoEn: string | null
  suscripcionFin: string | null
  pagoExternoId: string | null
}

export interface Pagina<T> {
  contenido: T[]
  pagina: number
  tamano: number
  totalElementos: number
  totalPaginas: number
}

export interface Cliente {
  id: number
  rut: string
  rutFormateado: string
  nombreCompleto: string
  telefonoWhatsapp: string | null
  email: string | null
  notas: string | null
  creadoEn: string
}

export interface Producto {
  id: number
  sku: string | null
  tipo: TipoProducto
  marca: string | null
  modelo: string | null
  color: string | null
  material: string | null
  tipoCristal: string | null
  tratamientos: string | null
  descripcion: string
  precioVentaClp: number
  costoClp: number
  stockActual: number
  stockMinimo: number
  stockBajo: boolean
  activo: boolean
}

export interface Receta {
  id: number
  folioLibro: number | null
  clienteId: number
  clienteNombre: string | null
  clienteRut: string | null
  clienteTelefono: string | null
  fechaEmision: string
  fechaDespacho: string
  profesionalNombre: string
  profesionalRut: string | null
  tipoUso: TipoUso
  odEsfera: number | null
  odCilindro: number | null
  odEje: number | null
  odAdicion: number | null
  odDp: number | null
  odAltura: number | null
  oiEsfera: number | null
  oiCilindro: number | null
  oiEje: number | null
  oiAdicion: number | null
  oiDp: number | null
  oiAltura: number | null
  estado: 'BORRADOR' | 'VIGENTE' | 'ANULADA'
  motivoAnulacion: string | null
  anuladaEn: string | null
  creadoEn: string
}

export interface ItemOrden {
  id: number
  productoId: number | null
  tipo: TipoItemOrden
  descripcion: string
  cantidad: number
  precioUnitarioClp: number
  subtotalClp: number
}

export interface PagoOrden {
  id: number
  montoClp: number
  medioPago: MedioPago
  referencia: string | null
  registradoEn: string
}

export interface Orden {
  id: number
  numeroOrden: number
  /** null = venta a consumidor final sin cliente registrado. */
  clienteId: number | null
  clienteNombre: string | null
  clienteRut: string | null
  clienteTelefono: string | null
  recetaId: number | null
  folioLibro: number | null
  estado: EstadoOrden
  fechaPrometida: string | null
  atrasada: boolean
  observaciones: string | null
  subtotalClp: number
  descuentoClp: number
  totalClp: number
  abonadoClp: number
  saldoClp: number
  costoTotalClp: number
  armazonPropio: boolean
  creadoEn: string
  entregadoEn: string | null
  items: ItemOrden[]
  pagos: PagoOrden[]
}

export interface ItemSolicitud {
  productoId: number | null
  tipo: TipoItemOrden
  descripcion?: string
  cantidad: number
  precioUnitarioClp?: number
  costoUnitarioClp?: number
}

export interface PagoSolicitud {
  medioPago: MedioPago
  montoClp: number
  referencia?: string
}

export interface RecetaSolicitud {
  clienteId: number
  fechaEmision: string
  fechaDespacho?: string
  profesionalNombre: string
  profesionalId?: number | null
  profesionalRut?: string
  tipoUso: TipoUso
  odEsfera?: number | null
  odCilindro?: number | null
  odEje?: number | null
  odAdicion?: number | null
  odDp?: number | null
  odAltura?: number | null
  oiEsfera?: number | null
  oiCilindro?: number | null
  oiEje?: number | null
  oiAdicion?: number | null
  oiDp?: number | null
  oiAltura?: number | null
}

export interface SolicitudOrden {
  /** null = venta a consumidor final (solo lentes de sol, accesorios o servicios). */
  clienteId: number | null
  recetaId?: number | null
  receta?: RecetaSolicitud | null
  fechaPrometida?: string | null
  observaciones?: string | null
  armazonPropio: boolean
  descuentoClp: number
  items: ItemSolicitud[]
  pagos?: PagoSolicitud[]
}

export interface MovimientoCaja {
  pagoId: number
  ordenId: number
  numeroOrden: number | null
  clienteNombre: string | null
  montoClp: number
  medioPago: MedioPago
  referencia: string | null
  registradoEn: string
}

export interface SaldoPendiente {
  ordenId: number
  numeroOrden: number
  clienteNombre: string | null
  totalClp: number
  abonadoClp: number
  saldoClp: number
  estado: EstadoOrden
  fechaPrometida: string | null
}

export interface ResumenCaja {
  desde: string
  hasta: string
  totalEfectivoClp: number
  totalTarjetaClp: number
  totalTransferenciaClp: number
  totalDiaClp: number
  cantidadPagos: number
  dias: DiaCaja[]
  movimientos: MovimientoCaja[]
  saldosPendientes: SaldoPendiente[]
}

export interface DiaCaja {
  fecha: string
  efectivoClp: number
  tarjetaClp: number
  transferenciaClp: number
  totalClp: number
  cantidadPagos: number
}

export interface Cita {
  id: number
  clienteId: number | null
  pacienteNombre: string
  pacienteRut: string | null
  pacienteTelefono: string | null
  profesionalNombre: string
  box: string | null
  inicio: string
  fin: string
  estado: EstadoCita
  notas: string | null
  recetaId: number | null
}

export interface LineaMargen {
  ordenId: number
  numeroOrden: number
  clienteNombre: string | null
  fecha: string
  estado: EstadoOrden
  ventaClp: number
  costoClp: number
  utilidadClp: number
  margenPorcentaje: number
}

export interface ReporteMargenes {
  desde: string
  hasta: string
  totalVentasClp: number
  totalCostosClp: number
  utilidadClp: number
  margenPorcentaje: number
  cantidadOrdenes: number
  ordenes: LineaMargen[]
}

export interface ReporteMensual {
  mesComparacion: string
  mesAnterior: string
  ventasMesAnteriorClp: number
  meses: MesReporte[]
}

export interface MesReporte {
  mes: string
  desde: string
  hasta: string
  ventasClp: number
  costosClp: number
  utilidadClp: number
}

export interface CostosOrden {
  ordenId: number
  numeroOrden: number
  items: {
    id: number
    descripcion: string
    cantidad: number
    costoUnitarioClp: number
  }[]
}

export interface Auditoria {
  id: number
  opticaId: number | null
  opticaNombre: string | null
  usuarioId: number | null
  usuarioEmail: string
  usuarioRol: string
  recurso: string
  recursoId: number | null
  accion: string
  resultado: 'OK' | 'DENEGADO'
  ip: string | null
  agente: string | null
  ocurridoEn: string
}

export interface Atencion {
  id: number
  clienteId: number
  clienteNombre: string
  clienteRut: string
  profesionalId: number
  profesionalNombre: string
  citaId: number | null
  fechaHora: string
  motivoConsulta: string | null
  antecedentes: string | null
  usaLentes: boolean
  cirugiaRefractiva: boolean
  diabetes: boolean
  avLejosOdSc: number | null
  avLejosOiSc: number | null
  avLejosOdCc: number | null
  avLejosOiCc: number | null
  avCercaOdSc: number | null
  avCercaOiSc: number | null
  avCercaOdCc: number | null
  avCercaOiCc: number | null
  objOdEsfera: number | null
  objOdCilindro: number | null
  objOdEje: number | null
  objOiEsfera: number | null
  objOiCilindro: number | null
  objOiEje: number | null
  pioOd: number | null
  pioOi: number | null
  diagnosticoCie10: string | null
  diagnosticoTexto: string | null
  plan: string | null
  derivado: boolean
  motivoDerivacion: string | null
  creadoEn: string
  hashSha256: string | null
  firmadoEn: string | null
  firmadoPor: number | null
  firmaValida: boolean
}

export interface AtencionSolicitud {
  clienteId: number
  profesionalId?: number | null
  citaId?: number | null
  fechaHora?: string | null
  motivoConsulta?: string | null
  antecedentes?: string | null
  usaLentes: boolean
  cirugiaRefractiva: boolean
  diabetes: boolean
  avLejosOdSc?: number | null
  avLejosOiSc?: number | null
  avLejosOdCc?: number | null
  avLejosOiCc?: number | null
  avCercaOdSc?: number | null
  avCercaOiSc?: number | null
  avCercaOdCc?: number | null
  avCercaOiCc?: number | null
  objOdEsfera?: number | null
  objOdCilindro?: number | null
  objOdEje?: number | null
  objOiEsfera?: number | null
  objOiCilindro?: number | null
  objOiEje?: number | null
  pioOd?: number | null
  pioOi?: number | null
  diagnosticoCie10?: string | null
  diagnosticoTexto?: string | null
  plan?: string | null
  derivado: boolean
  motivoDerivacion?: string | null
}
