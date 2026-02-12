import { NextResponse } from 'next/server';

const API_KEY = process.env.GOOGLE_SHEETS_API_KEY;
const SHEET_ID = process.env.GOOGLE_SHEET_ID;
const BASE = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}`;

export async function GET() {
  try {
    const [metricsRes, testsRes, backlogRes] = await Promise.all([
      fetch(`${BASE}/values/Metrics!C6:C7?key=${API_KEY}`),
      fetch(`${BASE}/values/'Test Log'!A4:M200?key=${API_KEY}`),
      fetch(`${BASE}/values/'Test Backlog'!A4:H200?key=${API_KEY}`),
    ]);

    const metricsData = await metricsRes.json();
    const testsData = await testsRes.json();
    const backlogData = await backlogRes.json();

    console.log('Metrics raw:', JSON.stringify(metricsData));
    console.log('Tests raw:', JSON.stringify(testsData).slice(0, 500));
    console.log('Backlog raw:', JSON.stringify(backlogData).slice(0, 500));

    const metricsRows = metricsData.values || [];
    let cvr = 0, aov = 0;
    if (metricsRows.length >= 1) {
      const cvrVal = String(metricsRows[0]?.[0] || '0').replace(/[%$,]/g, '');
      cvr = parseFloat(cvrVal) || 0;
    }
    if (metricsRows.length >= 2) {
      const aovVal = String(metricsRows[1]?.[0] || '0').replace(/[$,]/g, '');
      aov = parseFloat(aovVal) || 0;
    }

    const testRows = testsData.values || [];
    const tests = testRows
      .filter(row => row.length >= 3 && row[2] && String(row[2]).trim() !== '')
      .map((row, i) => ({
        id: i + 1,
        testNum: row[0] || '',
        stage: mapStageToKey(row[1] || ''),
        name: row[2] || '',
        hypothesis: row[3] || '',
        whatChanged: row[4] || '',
        benchmark: row[5] || '',
        result: row[6] || '',
        lift: row[7] || '',
        impact: row[8] || 'CVR',
        status: row[9] || 'Planned',
        startDate: row[10] || '',
        endDate: row[11] || '',
        notes: row[12] || '',
      }));

    const backlogRows = backlogData.values || [];
    const backlog = backlogRows
      .filter(row => row.length >= 2 && row[1] && String(row[1]).trim() !== '')
      .map((row, i) => ({
        id: i + 1,
        stage: mapStageToKey(row[0] || ''),
        idea: row[1] || '',
        hypothesis: row[2] || '',
        ease: parseInt(row[3]) || 3,
        importance: parseInt(row[4]) || 3,
        likelihood: parseInt(row[5]) || 3,
        status: row[7] || 'Idea',
      }));

    console.log(`Parsed: cvr=${cvr}, aov=${aov}, tests=${tests.length}, backlog=${backlog.length}`);

    return NextResponse.json({ cvr, aov, tests, backlog });
  } catch (error) {
    console.error('Sheets API error:', error);
    return NextResponse.json({ error: 'Failed to fetch data', details: String(error) }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { type, data } = body;

    let range, values;

    if (type === 'test') {
      range = "'Test Log'!A:M";
      values = [[
        data.testNum || '', mapKeyToStage(data.stage) || '', data.name || '',
        data.hypothesis || '', data.whatChanged || '', data.benchmark || '',
        data.result || '', data.lift || '', data.impact || 'CVR',
        data.status || 'Planned', data.startDate || '', data.endDate || '',
        data.notes || '',
      ]];
    } else if (type === 'backlog') {
      range = "'Test Backlog'!A:H";
      values = [[
        mapKeyToStage(data.stage) || '', data.idea || '', data.hypothesis || '',
        data.ease || 3, data.importance || 3, data.likelihood || 3,
        '', data.status || 'Idea',
      ]];
    } else {
      return NextResponse.json({ error: 'Invalid type' }, { status: 400 });
    }

    const res = await fetch(
      `${BASE}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS&key=${API_KEY}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ values }) }
    );

    const result = await res.json();
    return NextResponse.json({ success: true, result });
  } catch (error) {
    console.error('Sheets write error:', error);
    return NextResponse.json({ error: 'Failed to write data' }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const body = await request.json();
    const { type, rowIndex, data } = body;

    let range, values;

    if (type === 'test') {
      const sheetRow = rowIndex + 4;
      range = `'Test Log'!A${sheetRow}:M${sheetRow}`;
      values = [[
        data.testNum || '', mapKeyToStage(data.stage) || '', data.name || '',
        data.hypothesis || '', data.whatChanged || '', data.benchmark || '',
        data.result || '', data.lift || '', data.impact || 'CVR',
        data.status || 'Planned', data.startDate || '', data.endDate || '',
        data.notes || '',
      ]];
    } else if (type === 'backlog') {
      const sheetRow = rowIndex + 4;
      range = `'Test Backlog'!A${sheetRow}:H${sheetRow}`;
      values = [[
        mapKeyToStage(data.stage) || '', data.idea || '', data.hypothesis || '',
        data.ease || 3, data.importance || 3, data.likelihood || 3,
        '', data.status || 'Idea',
      ]];
    } else {
      return NextResponse.json({ error: 'Invalid type' }, { status: 400 });
    }

    const res = await fetch(
      `${BASE}/values/${range}?valueInputOption=USER_ENTERED&key=${API_KEY}`,
      { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ values }) }
    );

    const result = await res.json();
    return NextResponse.json({ success: true, result });
  } catch (error) {
    console.error('Sheets update error:', error);
    return NextResponse.json({ error: 'Failed to update data' }, { status: 500 });
  }
}

function mapStageToKey(stage) {
  const s = String(stage).trim();
  if (s.includes('Ad') && s.includes('Opt')) return 'ad-optin';
  if (s.includes('Opt') && s.includes('Checkout')) return 'optin-checkout';
  if (s.includes('Checkout') && s.includes('Purchase')) return 'checkout-purchase';
  if (s.includes('Order') || s.includes('Bump')) return 'order-bumps';
  if (s.includes('Upsell 1') || s.includes('DS1') || s.includes('Downsell')) return 'upsell1-ds1';
  if (s.includes('Upsell 2') || s.includes('Mito')) return 'upsell2';
  if (s.includes('Booking')) return 'booking';
  return 'ad-optin';
}

function mapKeyToStage(key) {
  const map = {
    'ad-optin': 'Ad → Opt-In',
    'optin-checkout': 'Opt-In → Checkout',
    'checkout-purchase': 'Checkout → Purchase',
    'order-bumps': 'Order Bumps',
    'upsell1-ds1': 'Upsell 1 / DS1',
    'upsell2': 'Upsell 2 (MitoBurn)',
    'booking': 'Booking Page',
  };
  return map[key] || 'Ad → Opt-In';
}
