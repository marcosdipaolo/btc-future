import { useEffect } from 'react';
import { X, AlertTriangle } from 'lucide-react';

interface ModalContent {
  title: string;
  body: React.ReactNode;
}

const CONTENTS: Record<string, ModalContent> = {
  powerlaw: {
    title: '¿Qué es la Ley de Potencia?',
    body: (
      <div className="space-y-4">
        <p>
          La Ley de Potencia (o Power Law) es un patrón matemático que describe cómo crecen muchas cosas en la naturaleza y la economía.
        </p>
        <p>
          <strong className="text-orange-400">Analogía simple:</strong> Pensá en cómo crecen las ciudades. Nueva York no creció el mismo número de personas cada año; creció <em>proporcionalmente</em>. Cuanto más grande era, más rápido crecía. Eso es una ley de potencia.
        </p>
        <p>
          Bitcoin sigue el mismo patrón: su precio crece de forma <em>predecible</em> a lo largo del tiempo, aunque con oscilaciones salvajes arriba y abajo.
        </p>
        <div className="bg-surface border border-border rounded p-3">
          <p className="font-mono text-sm text-orange-400">precio = C × días_desde_génesis ^ 5.4</p>
          <p className="text-xs text-muted mt-1">~5.4 es el exponente que mejor explica el historial de BTC</p>
        </div>
        <p>
          En el gráfico log-log (ambos ejes en escala logarítmica), esta curva se convierte en una <strong>línea recta</strong>. Que los datos reales se alineen en una recta es la evidencia de que la Ley de Potencia funciona.
        </p>
        <p>
          <strong>R² ~0.96</strong> significa que el modelo explica el 96% de la variación histórica del precio de Bitcoin. Es uno de los mejores ajustes conocidos para cualquier activo financiero.
        </p>
        <div className="bg-red-950 border border-red-800 rounded p-3 flex gap-2">
          <AlertTriangle className="text-red-400 shrink-0 mt-0.5" size={16} />
          <p className="text-red-300 text-sm">
            Modelo matemático histórico — no garantiza resultados futuros. El pasado no predice el futuro con certeza.
          </p>
        </div>
      </div>
    ),
  },
  residuals: {
    title: '¿Qué son los Residuos?',
    body: (
      <div className="space-y-4">
        <p>
          Los residuos miden la <strong>distancia</strong> entre el precio real de Bitcoin y el precio que predice la Ley de Potencia.
        </p>
        <p>
          <strong className="text-orange-400">Analogía simple:</strong> Si el precio justo de un café es $3, y hoy lo venden a $4, el residuo es +$1 (está caro). Si lo venden a $2, el residuo es -$1 (está barato).
        </p>
        <div className="bg-surface border border-border rounded p-3 space-y-2">
          <p className="font-mono text-sm">
            <span className="text-orange-400">residuo</span> = log10(precio_real) - log10(precio_justo)
          </p>
          <p className="font-mono text-sm">
            <span className="text-blue-400">z-score</span> = residuo ÷ sigma (desviación estándar)
          </p>
        </div>
        <p>
          En el gráfico de residuos:
        </p>
        <ul className="list-none space-y-2">
          <li className="flex items-start gap-2">
            <span className="text-orange-400">■</span>
            <span><strong>Barras naranjas</strong> = Bitcoin está <em>más caro</em> de lo que sugiere la tendencia</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-blue-400">■</span>
            <span><strong>Barras azules</strong> = Bitcoin está <em>más barato</em> de lo que sugiere la tendencia</span>
          </li>
        </ul>
        <p>
          Las líneas punteadas en <strong>±2σ</strong> son los extremos históricos. Cuando el precio cruza esas líneas, históricamente ha vuelto al centro.
        </p>
        <div className="bg-red-950 border border-red-800 rounded p-3 flex gap-2">
          <AlertTriangle className="text-red-400 shrink-0 mt-0.5" size={16} />
          <p className="text-red-300 text-sm">
            Modelo matemático histórico — no garantiza resultados futuros.
          </p>
        </div>
      </div>
    ),
  },
  fourier: {
    title: '¿Qué es el Análisis de Fourier?',
    body: (
      <div className="space-y-4">
        <p>
          El Análisis de Fourier es una técnica matemática que <strong>descompone una señal compleja en ondas simples</strong>.
        </p>
        <p>
          <strong className="text-orange-400">Analogía simple:</strong> Una canción es una mezcla de miles de notas musicales. Fourier separa esas notas una por una. Acá hacemos lo mismo con los ciclos de Bitcoin.
        </p>
        <p>
          Primero calculamos los <strong>residuos</strong> (cuánto se desvía Bitcoin de su tendencia). Luego le aplicamos la Transformada de Fourier para encontrar los ciclos que se repiten:
        </p>
        <ul className="list-none space-y-2 text-sm">
          <li className="flex items-start gap-2">
            <span className="text-orange-400">▶</span>
            <span><strong>Fundamental</strong>: el ciclo más largo (cercano a los ~4 años del halving)</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-blue-400">▶</span>
            <span><strong>Armónicos</strong>: ciclos más cortos (2 años, 1 año, 6 meses...)</span>
          </li>
        </ul>
        <p>
          Podés activar y desactivar cada armónico para ver su contribución individual a los ciclos de Bitcoin.
        </p>
        <p>
          La <strong>línea verde punteada</strong> es el pronóstico: extrapolamos esas ondas hacia el futuro para estimar cuándo podría ser el próximo pico o fondo.
        </p>
        <div className="bg-red-950 border border-red-800 rounded p-3 flex gap-2">
          <AlertTriangle className="text-red-400 shrink-0 mt-0.5" size={16} />
          <p className="text-red-300 text-sm">
            Modelo matemático histórico — no garantiza resultados futuros. El mercado puede comportarse de forma impredecible.
          </p>
        </div>
      </div>
    ),
  },
  cycles: {
    title: '¿Cómo funciona el Pronóstico de Ciclos?',
    body: (
      <div className="space-y-4">
        <p>
          El pronóstico combina dos cosas:
        </p>
        <div className="bg-surface border border-border rounded p-3 space-y-2">
          <p><span className="text-orange-400">1.</span> <strong>Tendencia</strong>: la Ley de Potencia nos dice a qué nivel debería estar Bitcoin según su historial</p>
          <p><span className="text-blue-400">2.</span> <strong>Ciclos</strong>: el Análisis de Fourier nos dice en qué parte del ciclo estamos ahora</p>
        </div>
        <p>
          <strong className="text-orange-400">Analogía simple:</strong> Es como saber que el océano sube de nivel cada año (tendencia) Y que hay mareas que suben y bajan dos veces al día (ciclos). Sumando ambos podés estimar el nivel del agua en cualquier momento.
        </p>
        <p>Las 4 fases del mercado:</p>
        <ul className="list-none space-y-2 text-sm">
          <li className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-none" style={{ background: '#3b82f6' }} />
            <strong className="text-blue-400">Acumulación</strong>: precio bajo, empezando a subir — oportunidad histórica
          </li>
          <li className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-none" style={{ background: '#22c55e' }} />
            <strong className="text-green-400">Alcista</strong>: precio subiendo, mercado optimista
          </li>
          <li className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-none" style={{ background: '#f97316' }} />
            <strong className="text-orange-400">Distribución</strong>: precio alto, empezando a bajar — momento de cautela
          </li>
          <li className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-none" style={{ background: '#ef4444' }} />
            <strong className="text-red-400">Bajista</strong>: precio cayendo, mercado pesimista
          </li>
        </ul>
        <div className="bg-red-950 border border-red-800 rounded p-3 flex gap-2">
          <AlertTriangle className="text-red-400 shrink-0 mt-0.5" size={16} />
          <p className="text-red-300 text-sm">
            <strong>Advertencia importante:</strong> Este es un modelo matemático basado en patrones históricos, NO una bola de cristal. Bitcoin puede comportarse de formas completamente inesperadas. Nunca inviertas más de lo que podés perder.
          </p>
        </div>
      </div>
    ),
  },
};

interface Props {
  contentKey: string | null;
  onClose: () => void;
}

export function EducationalModal({ contentKey, onClose }: Props) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  if (!contentKey) return null;
  const content = CONTENTS[contentKey];
  if (!content) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(2,6,23,0.85)' }}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg border border-border bg-surface overflow-hidden"
        style={{ maxHeight: '80vh' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <h2 className="text-sm font-bold text-text uppercase tracking-widest">{content.title}</h2>
          <button
            onClick={onClose}
            className="text-muted hover:text-text transition-colors p-1"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto text-sm text-muted leading-relaxed" style={{ maxHeight: 'calc(80vh - 52px)' }}>
          {content.body}
        </div>
      </div>
    </div>
  );
}

export type ModalKey = keyof typeof CONTENTS;
