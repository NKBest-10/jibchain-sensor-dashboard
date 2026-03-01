export const jibchain = {
  id: 8899,
  name: 'JIBCHAIN L1',
  nativeCurrency: {
    decimals: 18,
    name: 'JBC',
    symbol: 'JBC',
  },
  rpcUrls: {
    default: { http: ['https://rpc-l1.jibchain.net'] },
    public: { http: ['https://rpc-l1.jibchain.net'] },
  },
  blockExplorers: {
    default: { name: 'JIBCHAIN Explorer', url: 'https://exp.jibchain.net' },
  },
};

export const FACTORY_ADDRESS = '0x63bB41b79b5aAc6e98C7b35Dcb0fE941b85Ba5Bb';
export const UNIVERSAL_SIGNER = '0xcB0e58b011924e049ce4b4D62298Edf43dFF0BDd';

export const FactoryABI = [
  {
    name: 'getStoreInfo',
    inputs: [{ name: 'store', type: 'address' }],
    outputs: [
      { name: 'nickname', type: 'string' },
      { name: 'owner', type: 'address' },
      { name: 'authorizedSensorCount', type: 'uint256' },
      { name: 'deployedBlock', type: 'uint128' },
      { name: 'description', type: 'string' }
    ],
    stateMutability: 'view',
    type: 'function'
  }
] as const;

export const StoreABI = [
  {
    name: 'getAllFields',
    outputs: [{
      components: [
        { name: 'name', type: 'string' },
        { name: 'unit', type: 'string' },
        { name: 'dtype', type: 'string' }
      ],
      type: 'tuple[]'
    }],
    stateMutability: 'view',
    type: 'function'
  },
  {
    name: 'getLatestRecord',
    inputs: [{ name: 'sensor', type: 'address' }],
    outputs: [
      { name: '', type: 'uint256' },
      { name: '', type: 'int256[]' }
    ],
    stateMutability: 'view',
    type: 'function'
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: 'address', name: 'sensor', type: 'address' },
      { indexed: false, internalType: 'uint256', name: 'timestamp', type: 'uint256' },
      { indexed: false, internalType: 'int256[]', name: 'values', type: 'int256[]' }
    ],
    name: 'RecordStored',
    type: 'event'
  }
] as const;
