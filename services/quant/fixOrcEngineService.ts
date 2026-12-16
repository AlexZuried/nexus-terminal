import {
  FixOrcEngineState,
  FixSession,
  RawFixMessage,
  DropCopyClearingEvent,
  BinaryItchFeedPacket,
} from '../../types';
import { soundService } from '../system/soundService';

class FixOrcEngineService {
  private state: FixOrcEngineState;
  private listeners: Array<(state: FixOrcEngineState) => void> = [];
  private trafficTimer: any = null;

  constructor() {
    this.state = this.getInitialState();
    this.startLiveTrafficSimulation();
  }

  private getInitialState(): FixOrcEngineState {
    const sessions: FixSession[] = [
      {
        sessionId: 'FIX-SES-01',
        sessionName: 'Citadel Securities Primary Order Flow',
        senderCompId: 'CITADEL_HFT',
        targetCompId: 'OMNI_EXCH_GATEWAY_01',
        fixVersion: 'FIX.4.4',
        sessionType: 'ORDER_ROUTING_NEW_ORDER',
        port: 9801,
        status: 'LOGGED_IN',
        inMsgSeqNum: 104820,
        outMsgSeqNum: 104819,
        heartBtIntSec: 30,
        latencyMicrosec: 142,
        lastHeartbeat: 'JUST NOW',
        encryption: 'TLS_1_3_MUTUAL_AUTH',
        messagesProcessed24h: 3840200,
      },
      {
        sessionId: 'FIX-SES-02',
        sessionName: 'Jane Street Capital Drop-Copy Clearing Feed',
        senderCompId: 'JANE_STREET_EXEC',
        targetCompId: 'OMNI_DROP_COPY_01',
        fixVersion: 'FIX.5.0SP2',
        sessionType: 'DROP_COPY_CLEARING',
        port: 9802,
        status: 'LOGGED_IN',
        inMsgSeqNum: 89410,
        outMsgSeqNum: 89410,
        heartBtIntSec: 30,
        latencyMicrosec: 185,
        lastHeartbeat: '1s ago',
        encryption: 'TLS_1_3_MUTUAL_AUTH',
        messagesProcessed24h: 2190400,
      },
      {
        sessionId: 'FIX-SES-03',
        sessionName: 'Wintermute Algorithmic Quoting Line',
        senderCompId: 'WINTERMUTE_RFQ',
        targetCompId: 'OMNI_OUCH_ENGINE_01',
        fixVersion: 'ITCH_OUCH_BINARY',
        sessionType: 'QUOTE_STREAMING_OUCH',
        port: 9803,
        status: 'LOGGED_IN',
        inMsgSeqNum: 489200,
        outMsgSeqNum: 489201,
        heartBtIntSec: 10,
        latencyMicrosec: 68,
        lastHeartbeat: 'JUST NOW',
        encryption: 'TLS_1_3_MUTUAL_AUTH',
        messagesProcessed24h: 12480000,
      },
      {
        sessionId: 'FIX-SES-04',
        sessionName: 'Cumberland DRW Back-Office Risk Drop-Copy',
        senderCompId: 'CUMBERLAND_RISK',
        targetCompId: 'OMNI_DROP_COPY_02',
        fixVersion: 'FIX.4.4',
        sessionType: 'DROP_COPY_CLEARING',
        port: 9804,
        status: 'LOGGED_IN',
        inMsgSeqNum: 34120,
        outMsgSeqNum: 34120,
        heartBtIntSec: 30,
        latencyMicrosec: 210,
        lastHeartbeat: '2s ago',
        encryption: 'TLS_1_3_MUTUAL_AUTH',
        messagesProcessed24h: 980400,
      },
      {
        sessionId: 'FIX-SES-05',
        sessionName: 'Jump Crypto High-Throughput ITCH Market Data',
        senderCompId: 'JUMP_CRYPTO_CORE',
        targetCompId: 'OMNI_ITCH_MD_01',
        fixVersion: 'ITCH_OUCH_BINARY',
        sessionType: 'MARKET_DATA_ITCH',
        port: 9805,
        status: 'LOGGED_IN',
        inMsgSeqNum: 1420900,
        outMsgSeqNum: 1420900,
        heartBtIntSec: 5,
        latencyMicrosec: 42,
        lastHeartbeat: 'JUST NOW',
        encryption: 'TLS_1_3_MUTUAL_AUTH',
        messagesProcessed24h: 28400000,
      },
    ];

    const liveMessages: RawFixMessage[] = [
      {
        id: 'MSG-01',
        timestamp: '21:54:10.142 UTC',
        direction: 'INBOUND',
        msgType: 'D',
        msgTypeName: 'NewOrderSingle',
        seqNum: 104818,
        rawFixString: '8=FIX.4.4|9=154|35=D|49=CITADEL_HFT|56=OMNI_EXCH_GATEWAY_01|34=104818|52=20261010-21:54:10.142|11=ORD-90214|55=BTC-USDT|54=1|38=2.500|40=2|44=68420.00|59=1|10=148|',
        tagsParsed: {
          '8': 'FIX.4.4 (BeginString)',
          '35': 'D (NewOrderSingle)',
          '49': 'CITADEL_HFT (SenderCompID)',
          '56': 'OMNI_EXCH_GATEWAY_01 (TargetCompID)',
          '11': 'ORD-90214 (ClOrdID)',
          '55': 'BTC-USDT (Symbol)',
          '54': '1 (Buy)',
          '38': '2.500 (OrderQty)',
          '40': '2 (Limit)',
          '44': '68420.00 (Price)',
          '59': '1 (GoodTillCancel)',
        },
      },
      {
        id: 'MSG-02',
        timestamp: '21:54:10.145 UTC',
        direction: 'OUTBOUND',
        msgType: '8',
        msgTypeName: 'ExecutionReport (Fill)',
        seqNum: 104818,
        rawFixString: '8=FIX.4.4|9=188|35=8|49=OMNI_EXCH_GATEWAY_01|56=CITADEL_HFT|34=104818|52=20261010-21:54:10.145|37=EX-88219|11=ORD-90214|17=EXEC-4410|150=2|39=2|55=BTC-USDT|54=1|38=2.500|32=2.500|31=68420.00|151=0.000|14=2.500|6=68420.00|10=210|',
        tagsParsed: {
          '8': 'FIX.4.4 (BeginString)',
          '35': '8 (ExecutionReport)',
          '37': 'EX-88219 (OrderID)',
          '11': 'ORD-90214 (ClOrdID)',
          '17': 'EXEC-4410 (ExecID)',
          '150': '2 (Fill)',
          '39': '2 (Filled)',
          '55': 'BTC-USDT (Symbol)',
          '54': '1 (Buy)',
          '32': '2.500 (LastShares)',
          '31': '68420.00 (LastPx)',
          '6': '68420.00 (AvgPx)',
        },
      },
      {
        id: 'MSG-03',
        timestamp: '21:54:11.020 UTC',
        direction: 'INBOUND',
        msgType: 'D',
        msgTypeName: 'NewOrderSingle',
        seqNum: 89409,
        rawFixString: '8=FIX.5.0SP2|9=162|35=D|49=JANE_STREET_EXEC|56=OMNI_DROP_COPY_01|34=89409|52=20261010-21:54:11.020|11=JS-MM-4491|55=ETH-USDT|54=2|38=45.00|40=2|44=2685.50|59=0|10=082|',
        tagsParsed: {
          '8': 'FIX.5.0SP2 (BeginString)',
          '35': 'D (NewOrderSingle)',
          '49': 'JANE_STREET_EXEC (SenderCompID)',
          '11': 'JS-MM-4491 (ClOrdID)',
          '55': 'ETH-USDT (Symbol)',
          '54': '2 (Sell)',
          '38': '45.00 (OrderQty)',
          '44': '2685.50 (Price)',
        },
      },
      {
        id: 'MSG-04',
        timestamp: '21:54:11.024 UTC',
        direction: 'OUTBOUND',
        msgType: '8',
        msgTypeName: 'ExecutionReport (Drop-Copy Feed)',
        seqNum: 89410,
        rawFixString: '8=FIX.5.0SP2|9=192|35=8|49=OMNI_DROP_COPY_01|56=JANE_STREET_EXEC|34=89410|52=20261010-21:54:11.024|37=EX-90412|11=JS-MM-4491|17=EXEC-8819|150=F|39=2|55=ETH-USDT|54=2|38=45.00|32=45.00|31=2685.50|10=194|',
        tagsParsed: {
          '8': 'FIX.5.0SP2 (BeginString)',
          '35': '8 (ExecutionReport DropCopy)',
          '37': 'EX-90412 (OrderID)',
          '11': 'JS-MM-4491 (ClOrdID)',
          '17': 'EXEC-8819 (ExecID)',
          '150': 'F (Trade - DropCopy)',
          '55': 'ETH-USDT (Symbol)',
          '54': '2 (Sell)',
          '32': '45.00 (LastShares)',
          '31': '2685.50 (LastPx)',
        },
      },
    ];

    const dropCopyEvents: DropCopyClearingEvent[] = [
      {
        execId: 'EXEC-8819',
        clOrdId: 'JS-MM-4491',
        senderCompId: 'JANE_STREET_EXEC',
        clearingFirm: 'ABN AMRO Clearing Prime',
        symbol: 'ETH-USDT',
        side: 'SELL',
        orderQty: 45.0,
        price: 2685.5,
        notionalUsd: 120847.5,
        execType: 'FILL',
        liquidityRole: 'MAKER',
        matchedCounterparty: 'Wintermute Arb Node',
        timestamp: '21:54:11 UTC',
      },
      {
        execId: 'EXEC-4410',
        clOrdId: 'ORD-90214',
        senderCompId: 'CITADEL_HFT',
        clearingFirm: 'Goldman Sachs Digital Clearing',
        symbol: 'BTC-USDT',
        side: 'BUY',
        orderQty: 2.5,
        price: 68420.0,
        notionalUsd: 171050.0,
        execType: 'FILL',
        liquidityRole: 'TAKER',
        matchedCounterparty: 'Galaxy Digital OTC Pool',
        timestamp: '21:54:10 UTC',
      },
      {
        execId: 'EXEC-3392',
        clOrdId: 'WM-RFQ-1029',
        senderCompId: 'WINTERMUTE_RFQ',
        clearingFirm: 'B2C2 Multi-Asset Clearing',
        symbol: 'SOL-USDT',
        side: 'BUY',
        orderQty: 850.0,
        price: 154.2,
        notionalUsd: 131070.0,
        execType: 'FILL',
        liquidityRole: 'MAKER',
        matchedCounterparty: 'FalconX Prime Dealer',
        timestamp: '21:53:48 UTC',
      },
      {
        execId: 'EXEC-2918',
        clOrdId: 'CUMB-OPT-99',
        senderCompId: 'CUMBERLAND_RISK',
        clearingFirm: 'ED&F Man Capital Clearing',
        symbol: 'BTC-28OCT26-70000-C',
        side: 'SELL',
        orderQty: 10.0,
        price: 2450.0,
        notionalUsd: 24500.0,
        execType: 'FILL',
        liquidityRole: 'TAKER',
        matchedCounterparty: 'Brevan Howard Vol Fund',
        timestamp: '21:53:12 UTC',
      },
    ];

    const itchPackets: BinaryItchFeedPacket[] = [
      {
        packetSequence: 8941201,
        timestampNanosec: '21:54:11.890123901',
        messageType: 'A', // Add Order
        symbol: 'BTC-USDT',
        orderReferenceNumber: 'OR-9912041',
        shares: 1.25,
        priceScaled: 68418.5,
        side: 'B',
      },
      {
        packetSequence: 8941202,
        timestampNanosec: '21:54:11.890124100',
        messageType: 'E', // Executed
        symbol: 'BTC-USDT',
        orderReferenceNumber: 'OR-9912041',
        shares: 1.25,
        priceScaled: 68418.5,
        side: 'B',
      },
      {
        packetSequence: 8941203,
        timestampNanosec: '21:54:11.890204812',
        messageType: 'A',
        symbol: 'ETH-USDT',
        orderReferenceNumber: 'OR-7729104',
        shares: 20.0,
        priceScaled: 2686.1,
        side: 'S',
      },
      {
        packetSequence: 8941204,
        timestampNanosec: '21:54:11.890205900',
        messageType: 'C', // Cancel
        symbol: 'SOL-USDT',
        orderReferenceNumber: 'OR-5510293',
        shares: 100.0,
        priceScaled: 153.9,
        side: 'B',
      },
    ];

    return {
      sessions,
      liveMessages,
      dropCopyEvents,
      itchPackets,
      selectedSessionId: 'FIX-SES-01',
      totalThroughputMsgsSec: 42800,
      averageLatencyMicrosec: 129,
      dropCopyComplianceStatus: 'NOMINAL_MONITORED',
      isRawTagDisplayMode: false,
      activeOrderFilterSymbol: 'ALL',
    };
  }

  private startLiveTrafficSimulation() {
    this.trafficTimer = setInterval(() => {
      // Simulate microsecond message stream
      const rnd = Math.random();
      if (rnd > 0.4) {
        const seq = this.state.liveMessages.length + 104820;
        const price = (68400 + (Math.random() * 40 - 20)).toFixed(2);
        const qty = (Math.random() * 2 + 0.5).toFixed(3);
        const newMsg: RawFixMessage = {
          id: `MSG-${Date.now().toString().slice(-4)}`,
          timestamp: new Date().toLocaleTimeString() + `.${Math.floor(Math.random() * 900 + 100)} UTC`,
          direction: Math.random() > 0.5 ? 'INBOUND' : 'OUTBOUND',
          msgType: Math.random() > 0.3 ? '8' : 'D',
          msgTypeName: Math.random() > 0.3 ? 'ExecutionReport' : 'NewOrderSingle',
          seqNum: seq,
          rawFixString: `8=FIX.4.4|35=8|49=OMNI_EXCH|56=CITADEL_HFT|34=${seq}|55=BTC-USDT|54=1|38=${qty}|32=${qty}|31=${price}|150=2|39=2|10=210|`,
          tagsParsed: {
            '8': 'FIX.4.4',
            '35': '8 (ExecutionReport)',
            '55': 'BTC-USDT',
            '38': `${qty} (Qty)`,
            '31': `${price} (Price)`,
            '39': '2 (Filled)',
          },
        };

        const updatedMessages = [newMsg, ...this.state.liveMessages.slice(0, 49)];
        this.state = {
          ...this.state,
          liveMessages: updatedMessages,
          totalThroughputMsgsSec: Math.floor(40000 + Math.random() * 8000),
          averageLatencyMicrosec: Math.floor(115 + Math.random() * 25),
        };
        this.notify();
      }
    }, 2500);
  }

  public getState(): FixOrcEngineState {
    return this.state;
  }

  public subscribe(listener: (state: FixOrcEngineState) => void) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  public selectSession(sessionId: string) {
    this.state = {
      ...this.state,
      selectedSessionId: sessionId,
    };
    this.notify();
  }

  public toggleRawTagDisplay() {
    soundService.playClick();
    this.state = {
      ...this.state,
      isRawTagDisplayMode: !this.state.isRawTagDisplayMode,
    };
    this.notify();
  }

  /**
   * Inject and simulate an institutional FIX NewOrderSingle (MsgType=D)
   */
  public injectNewOrderSingle(
    symbol: string,
    side: '1' | '2', // 1=Buy, 2=Sell
    qty: number,
    price: number,
    senderCompId: string
  ): { clOrdId: string; execId: string } {
    soundService.playClick();

    const clOrdId = `FIX-ORD-${Math.floor(10000 + Math.random() * 90000)}`;
    const execId = `EXEC-${Math.floor(1000 + Math.random() * 9000)}`;
    const seq = this.state.liveMessages.length + 104900;
    const timeStr = new Date().toLocaleTimeString() + `.${Math.floor(Math.random() * 900 + 100)} UTC`;

    // 1. Inbound NewOrderSingle
    const inMsg: RawFixMessage = {
      id: `MSG-${Date.now().toString().slice(-4)}-IN`,
      timestamp: timeStr,
      direction: 'INBOUND',
      msgType: 'D',
      msgTypeName: 'NewOrderSingle',
      seqNum: seq,
      rawFixString: `8=FIX.4.4|9=160|35=D|49=${senderCompId}|56=OMNI_EXCH_GATEWAY_01|34=${seq}|11=${clOrdId}|55=${symbol}|54=${side}|38=${qty}|40=2|44=${price}|59=1|10=180|`,
      tagsParsed: {
        '8': 'FIX.4.4 (BeginString)',
        '35': 'D (NewOrderSingle)',
        '49': `${senderCompId} (SenderCompID)`,
        '11': `${clOrdId} (ClOrdID)`,
        '55': `${symbol} (Symbol)`,
        '54': side === '1' ? '1 (Buy)' : '2 (Sell)',
        '38': `${qty} (OrderQty)`,
        '44': `${price} (Price)`,
      },
    };

    // 2. Outbound ExecutionReport (Fill)
    const outMsg: RawFixMessage = {
      id: `MSG-${Date.now().toString().slice(-4)}-OUT`,
      timestamp: timeStr,
      direction: 'OUTBOUND',
      msgType: '8',
      msgTypeName: 'ExecutionReport (Fill)',
      seqNum: seq,
      rawFixString: `8=FIX.4.4|9=190|35=8|49=OMNI_EXCH_GATEWAY_01|56=${senderCompId}|34=${seq}|11=${clOrdId}|17=${execId}|150=2|39=2|55=${symbol}|54=${side}|38=${qty}|32=${qty}|31=${price}|10=220|`,
      tagsParsed: {
        '8': 'FIX.4.4 (BeginString)',
        '35': '8 (ExecutionReport)',
        '11': `${clOrdId} (ClOrdID)`,
        '17': `${execId} (ExecID)`,
        '150': '2 (Fill)',
        '39': '2 (Filled)',
        '55': `${symbol} (Symbol)`,
        '32': `${qty} (LastShares)`,
        '31': `${price} (LastPx)`,
      },
    };

    // 3. Drop-Copy Clearing Log
    const dropCopyEvent: DropCopyClearingEvent = {
      execId,
      clOrdId,
      senderCompId,
      clearingFirm: 'Institutional Tier-1 Prime Clearing',
      symbol,
      side: side === '1' ? 'BUY' : 'SELL',
      orderQty: qty,
      price,
      notionalUsd: qty * price,
      execType: 'FILL',
      liquidityRole: 'TAKER',
      matchedCounterparty: 'OmniExchange Liquidity Provider',
      timestamp: timeStr,
    };

    this.state = {
      ...this.state,
      liveMessages: [outMsg, inMsg, ...this.state.liveMessages],
      dropCopyEvents: [dropCopyEvent, ...this.state.dropCopyEvents],
    };

    soundService.playOrderPlaced();
    this.notify();

    return { clOrdId, execId };
  }

  /**
   * Trigger session heartbeat ping/pong resync
   */
  public pingHeartbeat(sessionId: string): boolean {
    soundService.playClick();
    const updated = this.state.sessions.map((s) => {
      if (s.sessionId === sessionId) {
        return {
          ...s,
          lastHeartbeat: 'JUST NOW',
          status: 'LOGGED_IN' as const,
        };
      }
      return s;
    });

    this.state = {
      ...this.state,
      sessions: updated,
    };

    soundService.playSuccess();
    this.notify();
    return true;
  }
}

export const fixOrcEngineService = new FixOrcEngineService();
