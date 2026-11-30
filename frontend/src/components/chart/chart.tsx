import Plotly from 'plotly.js-basic-dist-min';
import { type PlotParams } from 'react-plotly.js';
import createPlotlyComponent from 'react-plotly.js/factory';
import { languages } from '@/i18n/languages';
import './styles.css';

languages.forEach(({ plotlyLocale }) => plotlyLocale && Plotly.register(plotlyLocale));

const Plot = createPlotlyComponent(Plotly);

export const Chart = ({ data, layout, config, onRelayout }: PlotParams) => (
  <Plot
    data={data}
    layout={layout}
    config={config}
    style={{ width: '100%', height: '100%' }}
    useResizeHandler
    onRelayout={onRelayout}
  />
);
