import { NextResponse } from 'next/server';

const API_KEY = process.env.GOOGLE_SHEETS_API_KEY;
const SHEET_ID = process.env.GOOGLE_SHEET_ID;
const BASE = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}`;

export async function GET() {
  try {
    // Fetch all three sheets in parallel
    const [metricsRes, testsRes, backlogRes] = await Promise.all([
      fetch(`${BASE}/values/Metrics!B6:C11?key=${API_KEY}`),
      fetch(`${BASE}/values/'Test Log'!A3:M200?key=${API_KEY}`),
      fetch(`${BASE}/values/'Test Backlog'!A3:H200?key=${API_KEY}`),
    ]);

    const metricsData = await metricsRes.json();
    const testsData = await testsRes.json();
    const backlogData = await backlogRes.json();

    // Parse metrics
    const metricsRows = metricsData.values || [];
    let cvr = 0, aov = 0;
    if (metricsRows.length >= 1) cvr = parseFloat(metricsRows[0]?.[1]) || 0;
    if (metricsRows.length >= 2) aov = parseFloat(String(metricsRows[1]?.[1]).replace(/[$,]/g, '')) || 0;

    // Parse tests — row 0 is headers, data starts at row 1
    const testRows = testsData.values || [];
    const testHeaders = testRows[0] || [];
    const tests = testRows.slice(1)
      .filter(row => row[2] && row[2].trim() !== '') // must have a Test Name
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

    // Parse backlog — row 0 is headers
    const backlogRows = backlogData.values || [];
    const backlog = backlogRows.slice(1)
      .filter(row => row[1] && row[1].trim() !== '') // must have an Idea
      .map((row, i) => ({
        id: i + 1,
        stage: mapStageToKey(row[0] || ''),
        idea: row[1] || '',
        hypothesis: row[2] || '',
        ease: parseInt(row[3]) || 3,
        importance: parseInt(row[4]) || 3,
        likelihood: parseInt(row[5]) || 3,
        status: row[7] || 'Idea', // col 6 is Score (formula), col 7 is Status
      }));

    return NextResponse.json({ cvr, aov, tests, backlog });
  } catch (error) {
    console.error('Sheets API error:', error);
    return NextResponse.json({ error: 'Failed to fetch data' }, { status: 500 });
  }
}

// POST — append a new test or backlog item
export async function POST(request) {
  try {
    const body = await request.json();
    const { type, data } = body;

    let range, values;

    if (type === 'test') {
      range = "'Test Log'!A:M";
      values = [[
        data.testNum || '',
        mapKeyToStage(data.stage) || '',
        data.name || '',
        data.hypothesis || '',
        data.whatChanged || '',
        data.benchmark || '',
        data.result || '',
        data.lift || '',
        data.impact || 'CVR',
        data.status || 'Planned',
        data.startDate || '',
        data.endDate || '',
        data.notes || '',
      ]];
    } else if (type === 'backlog') {
      range = "'Test Backlog'!A:H";
      values = [[
        mapKeyToStage(data.stage) || '',
        data.idea || '',
        data.hypothesis || '',
        data.ease || 3,
        data.importance || 3,
        data.likelihood || 3,
        '', // Score column — formula in sheet
        data.status || 'Idea',
      ]];
    } else {
      return NextResponse.json({ error: 'Invalid type' }, { status: 400 });
    }

    const res = await fetch(
      `${BASE}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS&key=${API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ values }),
      }
    );

    const result = await res.json();
    return NextResponse.json({ success: true, result });
  } catch (error) {
    console.error('Sheets write error:', error);
    return NextResponse.json({ error: 'Failed to write data' }, { status: 500 });
  }
}

// PUT — update an existing row
export async function PUT(request) {
  try {
    const body = await request.json();
    const { type, rowIndex, data } = body;

    let range, values;

    if (type === 'test') {
      // rowIndex is 0-based from data rows, sheet data starts at row 4 (row 1=title, 2=subtitle, 3=headers)
      const sheetRow = rowIndex + 4;
      range = `'Test Log'!A${sheetRow}:M${sheetRow}`;
      values = [[
        data.testNum || '',
        mapKeyToStage(data.stage) || '',
        data.name || '',
        data.hypothesis || '',
        data.whatChanged || '',
        data.benchmark || '',
        data.result || '',
        data.lift || '',
        data.impact || 'CVR',
        data.status || 'Planned',
        data.startDate || '',
        data.endDate || '',
        data.notes || '',
      ]];
    } else if (type === 'backlog') {
      const sheetRow = rowIndex + 4;
      range = `'Test Backlog'!A${sheetRow}:H${sheetRow}`;
      values = [[
        mapKeyToStage(data.stage) || '',
        data.idea || '',
        data.hypothesis || '',
        data.ease || 3,
        data.importance || 3,
        data.likelihood || 3,
        '', // Score
        data.status || 'Idea',
      ]];
    } else {
      return NextResponse.json({ error: 'Invalid type' }, { status: 400 });
    }

    const res = await fetch(
      `${BASE}/values/${range}?valueInputOption=USER_ENTERED&key=${API_KEY}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ values }),
      }
    );

    const result = await res.json();
    return NextResponse.json({ success: true, result });
  } catch (error) {
    console.error('Sheets update error:', error);
    return NextResponse.json({ error: 'Failed to update data' }, { status: 500 });
  }
}

function mapStageToKey(stage) {
  const map = {
    'Ad → Opt-In': 'ad-optin',
    'Opt-In → Checkout': 'optin-checkout',
    'Checkout → Purchase': 'checkout-purchase',
    'Order Bumps': 'order-bumps',
    'Upsell 1 / DS1': 'upsell1-ds1',
    'Upsell 2 (MitoBurn)': 'upsell2',
    'Booking Page': 'booking',
  };
  return map[stage] || 'ad-optin';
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
