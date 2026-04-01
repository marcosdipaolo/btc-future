import { useState, useCallback } from 'react';
import { Header } from './components/Header';
import { SummaryPanel } from './components/SummaryPanel';
import { PowerLawPanel } from './components/panels/PowerLawPanel';
import { ResidualsPanel } from './components/panels/ResidualsPanel';
import { FourierPanel } from './components/panels/FourierPanel';
import { MarketCyclesPanel } from './components/panels/MarketCyclesPanel';
import { EducationalModal } from './components/EducationalModal';
import { useBTCData } from './hooks/useBTCData';

// Panel IDs
type PanelId = 'powerlaw' | 'residuals' | 'fourier' | 'cycles';

// Error boundary
import { Component } from 'react';
class ErrorBoundary extends Component<{ children: React.ReactNode; label: string }, { error: string | null }> {
  constructor(props: { children: React.ReactNode; label: string }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error: error.message };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="flex items-center justify-center h-full p-4">
          <div className="text-red-400 text-xs border border-red-800 p-3">
            <div className="font-bold mb-1">Error en {this.props.label}</div>
            <div className="text-muted">{this.state.error}</div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const { state, toggleHarmonic, setAllHarmonics } = useBTCData();
  const [mainPanel, setMainPanel] = useState<PanelId>('powerlaw');
  const [modalKey, setModalKey] = useState<string | null>(null);

  const panels: PanelId[] = ['powerlaw', 'residuals', 'fourier', 'cycles'];
  const bottomPanels = panels.filter(p => p !== mainPanel);

  const expandPanel = useCallback((id: PanelId) => {
    setMainPanel(id);
  }, []);

  const openModal = useCallback((key: string) => {
    setModalKey(key);
  }, []);

  const closeModal = useCallback(() => {
    setModalKey(null);
  }, []);

  const renderPanel = (id: PanelId, isMain: boolean) => {
    const { params, points, futurePoints, currentPrice, residuals, fftResult, activeHarmonics,
      reconstructedHistory, forecastValues, forecastTimestamps, phaseHistory, nextPeak } = state;

    switch (id) {
      case 'powerlaw':
        return (
          <ErrorBoundary label="Power Law">
            <PowerLawPanel
              params={params}
              points={points}
              futurePoints={futurePoints}
              currentPrice={currentPrice}
              onExpand={!isMain ? () => expandPanel(id) : undefined}
              onHelp={() => openModal('powerlaw')}
              isMain={isMain}
            />
          </ErrorBoundary>
        );
      case 'residuals':
        return (
          <ErrorBoundary label="Residuos">
            <ResidualsPanel
              points={points}
              sigma={params?.sigma ?? 0.28}
              onExpand={!isMain ? () => expandPanel(id) : undefined}
              onHelp={() => openModal('residuals')}
              isMain={isMain}
            />
          </ErrorBoundary>
        );
      case 'fourier':
        return (
          <ErrorBoundary label="Fourier">
            <FourierPanel
              fftResult={fftResult}
              activeHarmonics={activeHarmonics}
              residuals={residuals}
              reconstructedHistory={reconstructedHistory}
              forecastValues={forecastValues}
              forecastTimestamps={forecastTimestamps}
              points={points}
              onToggleHarmonic={toggleHarmonic}
              onSetAll={setAllHarmonics}
              onExpand={!isMain ? () => expandPanel(id) : undefined}
              onHelp={() => openModal('fourier')}
              isMain={isMain}
            />
          </ErrorBoundary>
        );
      case 'cycles':
        return (
          <ErrorBoundary label="Ciclos">
            <MarketCyclesPanel
              phaseHistory={phaseHistory}
              nextPeak={nextPeak}
              currentPrice={currentPrice}
              onExpand={!isMain ? () => expandPanel(id) : undefined}
              onHelp={() => openModal('cycles')}
              isMain={isMain}
            />
          </ErrorBoundary>
        );
    }
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden font-mono" style={{ background: '#020617', color: '#f8fafc' }}>
      {/* Header */}
      <Header
        signal={state.signal}
        currentPrice={state.currentPrice}
        currentPhase={state.currentPhase?.phase ?? null}
        lastUpdated={state.lastUpdated}
        loading={state.loading}
      />

      {/* Main area */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left: Panels */}
        <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
          {/* Loading overlay */}
          {state.loading && (
            <div className="flex items-center justify-center flex-1">
              <div className="text-center">
                <div className="text-orange-400 text-lg font-bold mb-2 animate-pulse">Cargando datos...</div>
                <div className="text-xs text-muted">Computando Power Law y Fourier</div>
              </div>
            </div>
          )}

          {!state.loading && (
            <>
              {/* Error banner */}
              {state.error && (
                <div className="px-3 py-1.5 bg-yellow-950 border-b border-yellow-800 text-yellow-300 text-xs">
                  ⚠ {state.error}
                </div>
              )}

              {/* Main panel (~55% height) */}
              <div className="border-b border-border" style={{ height: '55%' }}>
                {renderPanel(mainPanel, true)}
              </div>

              {/* Bottom panels (45% height, split 3 ways) */}
              <div className="flex flex-1 min-h-0 overflow-hidden" style={{ height: '45%' }}>
                {bottomPanels.map((id, idx) => (
                  <div
                    key={id}
                    className={`flex-1 min-w-0 overflow-hidden ${idx < bottomPanels.length - 1 ? 'border-r border-border' : ''}`}
                  >
                    {renderPanel(id, false)}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Right: Summary Panel */}
        {!state.loading && (
          <SummaryPanel
            signal={state.signal}
            currentPrice={state.currentPrice}
            params={state.params}
            currentPercentile={state.currentPercentile}
            currentPhase={state.currentPhase}
            nextPeak={state.nextPeak}
          />
        )}
      </div>

      {/* Educational Modal */}
      <EducationalModal contentKey={modalKey} onClose={closeModal} />
    </div>
  );
}
