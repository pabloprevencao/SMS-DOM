import { useState } from 'react';
import { ArrowLeft, HeartPulse, Leaf, Wrench } from 'lucide-react';
import { BRAND_LOGO_PATH } from './ModuleLogos';

export type DedicatedExpansionPillar = 'saude' | 'meio_ambiente';

interface PillarUnderConstructionViewProps {
  pillarKey: DedicatedExpansionPillar;
  onBackToPillars: () => void;
}

const PILLAR_THEME: Record<
  DedicatedExpansionPillar,
  {
    name: string;
    title: string;
    scope: string;
    headerBorder: string;
    borderAccent: string;
    iconBox: string;
    eyebrowText: string;
    primaryButton: string;
    topBarAccent: string;
  }
> = {
  saude: {
    name: 'Saúde Ocupacional',
    title: 'Saúde Ocupacional — Em construção',
    scope: 'Atestados médicos, PCMSO / ASO e indicadores de saúde.',
    headerBorder: 'border-cyan-500/35',
    borderAccent: 'border-cyan-500/35',
    iconBox: 'bg-cyan-500/12 border-cyan-500/40 text-cyan-400',
    eyebrowText: 'text-cyan-300',
    primaryButton: 'bg-cyan-400 hover:bg-cyan-300 text-slate-950',
    topBarAccent: 'text-cyan-300',
  },
  meio_ambiente: {
    name: 'Meio Ambiente',
    title: 'Meio Ambiente — Em construção',
    scope: 'Gestão de resíduos, consumo de água/energia e licenças.',
    headerBorder: 'border-green-500/35',
    borderAccent: 'border-green-500/35',
    iconBox: 'bg-green-500/12 border-green-500/40 text-green-400',
    eyebrowText: 'text-green-300',
    primaryButton: 'bg-green-400 hover:bg-green-300 text-slate-950',
    topBarAccent: 'text-green-300',
  },
};

export function PillarUnderConstructionView({
  pillarKey,
  onBackToPillars,
}: PillarUnderConstructionViewProps) {
  const [logoFailed, setLogoFailed] = useState(false);
  const theme = PILLAR_THEME[pillarKey];
  const Icon = pillarKey === 'saude' ? HeartPulse : Leaf;

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex flex-col">
      {/* Dedicated Pillar Top Bar — No Sidebar */}
      <header
        className={`module-themed-header border-b ${theme.headerBorder} backdrop-blur sticky top-0 z-30 transition-colors duration-300`}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={onBackToPillars}
              aria-label="Voltar aos Pilares — SMS DOM"
              className="bg-white rounded-lg px-3.5 py-1.5 flex items-center justify-center shrink-0 shadow-xs cursor-pointer"
            >
              {!logoFailed ? (
                <img
                  src={BRAND_LOGO_PATH}
                  alt="DOM Atacadista"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="h-7 w-auto object-contain select-none"
                />
              ) : (
                <span className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
                  DOM ATACADISTA
                </span>
              )}
            </button>

            <div className="min-w-0 hidden sm:flex items-center gap-2 text-sm">
              <span className="text-slate-400 whitespace-nowrap">SMS DOM</span>
              <span className="text-slate-600" aria-hidden="true">
                /
              </span>
              <span className={`font-semibold truncate ${theme.topBarAccent}`}>
                {theme.name}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onBackToPillars}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:text-white bg-[#111827] hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Voltar aos Pilares
          </button>
        </div>
      </header>

      {/* Centered Dedicated Pillar Card */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-12">
        <section
          aria-label={theme.title}
          className={`w-full max-w-xl bg-[#111827] border ${theme.borderAccent} rounded-2xl p-8 sm:p-10 text-center space-y-6`}
        >
          <div className="flex justify-center">
            <div
              className={`w-20 h-20 rounded-2xl border flex items-center justify-center ${theme.iconBox}`}
              aria-hidden="true"
            >
              <Icon className="w-10 h-10" />
            </div>
          </div>

          <div className="space-y-3">
            <p className="inline-flex items-center justify-center gap-2 text-xs font-medium">
              <span className={theme.eyebrowText}>{theme.name}</span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="inline-flex items-center gap-1 text-amber-300">
                <Wrench className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Em construção
              </span>
            </p>

            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white [text-wrap:balance]">
              {theme.title}
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-md mx-auto">
              Este módulo está em desenvolvimento e em breve será integrado às planilhas do SMS DOM.
            </p>

            <p className="text-xs text-slate-400 leading-relaxed max-w-md mx-auto pt-1">
              Escopo planejado: {theme.scope}
            </p>
          </div>

          <div className="pt-5 border-t border-slate-800/80 flex justify-center">
            <button
              type="button"
              onClick={onBackToPillars}
              className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${theme.primaryButton}`}
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              Voltar aos Pilares
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
