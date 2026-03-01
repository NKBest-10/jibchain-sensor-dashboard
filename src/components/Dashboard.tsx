import { useState, useEffect } from 'react';
import { createPublicClient, http } from 'viem';
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { ExternalLink, Database, RefreshCw } from 'lucide-react';
import { jibchain, FACTORY_ADDRESS, UNIVERSAL_SIGNER, FactoryABI, StoreABI } from '../lib/contracts';
import { processNumericValue, formatFieldName, calculateMovingAverage } from '../lib/dataProcessor';

const client = createPublicClient({
    chain: jibchain,
    transport: http('https://rpc-l1.jibchain.net')
});

const DEFAULT_STORE = '0xCd3Ec17ddFDa24f8F97131fa0FDf20e7cbd1A8Bb'; // FloodBoy001

export default function Dashboard() {
    const [storeAddress] = useState(DEFAULT_STORE);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [storeInfo, setStoreInfo] = useState<any>(null);
    const [currentBlock, setCurrentBlock] = useState<number>(0);
    const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

    const [, setFields] = useState<any[]>([]);
    const [metrics, setMetrics] = useState<any>({}); // Current, Min, Max stats

    const [chartData, setChartData] = useState<any[]>([]);
    const [activeChart, setActiveChart] = useState<'waterDepth' | 'batteryVoltage'>('waterDepth');

    const fetchData = async () => {
        try {
            setLoading(true);
            setError(null);

            const blockNum = await client.getBlockNumber();
            setCurrentBlock(Number(blockNum));

            // 1. Get Store Info
            const [nickname, owner, sensorCount, deployedBlock, description] = await client.readContract({
                address: FACTORY_ADDRESS as `0x${string}`,
                abi: FactoryABI,
                functionName: 'getStoreInfo',
                args: [storeAddress as `0x${string}`]
            }) as any;

            setStoreInfo({ nickname, owner, sensorCount: Number(sensorCount), deployedBlock: Number(deployedBlock), description });

            // 2. Get Fields
            const fieldData = await client.readContract({
                address: storeAddress as `0x${string}`,
                abi: StoreABI,
                functionName: 'getAllFields'
            }) as any;
            setFields(fieldData);

            // 3. Get Latest Record for fallback/current if needed
            // const [latestTimestamp, latestValues] = await client.readContract({
            //   address: storeAddress as `0x${string}`,
            //   abi: StoreABI,
            //   functionName: 'getLatestRecord',
            //   args: [UNIVERSAL_SIGNER as `0x${string}`]
            // }) as any;

            // 4. Get Historical Events
            const fromBlock = blockNum - BigInt(28800); // ~24h
            let events: any[] = [];
            try {
                events = await client.getContractEvents({
                    address: storeAddress as `0x${string}`,
                    abi: StoreABI,
                    eventName: 'RecordStored',
                    fromBlock: fromBlock,
                    toBlock: 'latest',
                    args: {
                        sensor: UNIVERSAL_SIGNER as `0x${string}`
                    }
                });
            } catch (err: any) {
                console.warn("Event fetch error:", err);
                /* Fallback handling omitted for brevity, usually paginate 2000 blocks */
            }

            const waterDepthIndex = fieldData.findIndex((f: any) => f.name.toLowerCase().includes('water_depth') && !f.name.includes('min') && !f.name.includes('max'));
            const voltageIndex = fieldData.findIndex((f: any) => f.name.toLowerCase().includes('battery_voltage') && !f.name.includes('min') && !f.name.includes('max'));

            let rawChartData = events.map((event: any) => {
                const ts = Number(event.args.timestamp) * 1000;
                const vals = event.args.values;

                return {
                    timestamp: ts,
                    timeFormatted: new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    waterDepth: waterDepthIndex >= 0 ? processNumericValue(vals[waterDepthIndex], fieldData[waterDepthIndex].unit) : null,
                    batteryVoltage: voltageIndex >= 0 ? processNumericValue(vals[voltageIndex], fieldData[voltageIndex].unit) : null,
                };
            }).sort((a, b) => a.timestamp - b.timestamp);

            // Smooth Data
            rawChartData = calculateMovingAverage(rawChartData, 'waterDepth', 3);
            rawChartData = calculateMovingAverage(rawChartData, 'batteryVoltage', 3);
            setChartData(rawChartData);

            // Calculate Table Stats
            let stats: any = {};
            fieldData.forEach((field: any, idx: number) => {
                const validValues = rawChartData.map(d => idx === waterDepthIndex ? d.waterDepth : (idx === voltageIndex ? d.batteryVoltage : null)).filter(v => v !== null);

                if (validValues.length > 0) {
                    const current = validValues[validValues.length - 1];
                    const min = Math.min(...validValues);
                    const max = Math.max(...validValues);

                    // Format name and apply unit
                    let displayName = formatFieldName(field.name);
                    if (displayName === 'Water Depth' && validValues.length > 0) {
                        displayName = `Water Depth (${validValues.length} samples)`;
                    }

                    stats[displayName] = {
                        current: `${current.toFixed(field.unit.includes('x10000') ? 4 : 3)} ${field.unit.replace(/ x\d+/, '')}`,
                        min: `${min.toFixed(field.unit.includes('x10000') ? 4 : 3)} ${field.unit.replace(/ x\d+/, '')}`,
                        max: `${max.toFixed(field.unit.includes('x10000') ? 4 : 3)} ${field.unit.replace(/ x\d+/, '')}`
                    };
                }
            });
            setMetrics(stats);
            setLastUpdated(new Date());
        } catch (err: any) {
            setError(err.message || "Failed to load sensor data.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [storeAddress]);

    const truncateAddress = (addr: string) => addr.slice(0, 10) + '...' + addr.slice(-6);

    if (loading && !storeInfo) return <div className="flex justify-center p-12"><RefreshCw className="animate-spin text-blue-500 w-8 h-8" /></div>;
    if (error) return <div className="p-4 bg-red-100 text-red-700 rounded-md m-4">Error: {error}</div>;

    return (
        <div className="max-w-5xl mx-auto p-4 md:p-6 font-sans">
            {/* Header Section */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">{storeInfo?.nickname || 'Latest Sensor Data'}</h1>
                        <p className="text-gray-500 text-sm mt-1">{storeInfo?.description}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green-50 text-green-700 border border-green-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
                            Current Block: {currentBlock}
                        </span>
                        <span className="text-xs text-gray-400">
                            Last Updated: {lastUpdated.toLocaleTimeString()}
                        </span>
                    </div>
                </div>

                <div className="mt-4 pt-4 border-t border-gray-50 flex items-center gap-2">
                    <a href={`https://exp.jibchain.net/address/${storeAddress}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800 transition-colors">
                        <Database className="w-4 h-4" />
                        {truncateAddress(storeAddress)}
                        <ExternalLink className="w-3 h-3" />
                    </a>
                </div>
            </div>

            {/* Chart Section */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6 relative overflow-hidden">
                {loading && <div className="absolute inset-0 bg-white/50 backdrop-blur-sm z-10 flex items-center justify-center"><RefreshCw className="animate-spin text-blue-500 w-6 h-6" /></div>}

                <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
                    <h2 className="text-lg font-semibold text-gray-800">
                        {activeChart === 'waterDepth' ? 'Water Depth Over Time' : 'Battery Voltage Over Time'}
                    </h2>
                    <div className="flex bg-gray-100 p-1 rounded-lg">
                        <button
                            onClick={() => setActiveChart('waterDepth')}
                            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${activeChart === 'waterDepth' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                        >
                            Water Depth
                        </button>
                        <button
                            onClick={() => setActiveChart('batteryVoltage')}
                            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${activeChart === 'batteryVoltage' ? 'bg-white text-green-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                        >
                            Battery Voltage
                        </button>
                    </div>
                </div>

                <div className="h-72 w-full">
                    {chartData.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                                <XAxis dataKey="timeFormatted" stroke="#9CA3AF" fontSize={12} tickMargin={10} />
                                <YAxis
                                    stroke="#9CA3AF"
                                    fontSize={12}
                                    tickFormatter={(val) => val.toFixed(activeChart === 'waterDepth' ? 2 : 1)}
                                    domain={['auto', 'auto']}
                                />
                                <Tooltip
                                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                                    labelStyle={{ color: '#6B7280', marginBottom: '4px' }}
                                />
                                <Line
                                    type="monotone"
                                    dataKey={activeChart === 'waterDepth' ? 'waterDepthSmoothed' : 'batteryVoltageSmoothed'}
                                    stroke={activeChart === 'waterDepth' ? '#3B82F6' : '#10B981'}
                                    strokeWidth={3}
                                    dot={{ r: 2, fill: activeChart === 'waterDepth' ? '#3B82F6' : '#10B981' }}
                                    activeDot={{ r: 6, strokeWidth: 0 }}
                                    name={activeChart === 'waterDepth' ? 'Depth (m)' : 'Voltage (V)'}
                                />
                            </LineChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="flex h-full items-center justify-center text-gray-400">
                            No historical data available
                        </div>
                    )}
                </div>
            </div>

            {/* Data Table */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden mb-6">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Metric</th>
                                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Current</th>
                                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Min</th>
                                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Max</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-100">
                            {Object.keys(metrics).map((metricName, idx) => (
                                <tr key={metricName} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{metricName}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{metrics[metricName].current}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{metrics[metricName].min}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{metrics[metricName].max}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Footer */}
            <div className="text-center text-xs text-gray-400 mt-8 mb-4 flex flex-col items-center gap-1">
                <p>Last Updated: {lastUpdated.toLocaleString()}</p>
                <div className="flex items-center gap-4 mt-2">
                    {storeInfo?.owner && (
                        <a href={`https://exp.jibchain.net/address/${storeInfo.owner}`} target="_blank" rel="noreferrer" className="hover:text-gray-600 focus:outline-none">
                            Owner: {truncateAddress(storeInfo.owner)}
                        </a>
                    )}
                    {storeInfo?.deployedBlock && (
                        <a href={`https://exp.jibchain.net/block/${storeInfo.deployedBlock}`} target="_blank" rel="noreferrer" className="hover:text-gray-600 focus:outline-none">
                            Block #{storeInfo.deployedBlock}
                        </a>
                    )}
                    <span>• {storeInfo?.sensorCount || 0} sensor(s)</span>
                </div>
            </div>
        </div>
    );
}
