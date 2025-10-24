/** @format */

import { describe, it, expect, beforeEach } from "vitest";
import { stringUtf8CV, uintCV, intCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_BATCH_ID = 101;
const ERR_INVALID_TEMPERATURE = 102;
const ERR_ORACLE_NOT_VERIFIED = 104;
const ERR_BATCH_NOT_FOUND = 105;
const ERR_TEMP_OUT_OF_RANGE = 106;
const ERR_LOG_ALREADY_EXISTS = 107;
const ERR_INVALID_ORACLE = 108;
const ERR_MAX_LOGS_EXCEEDED = 109;
const ERR_INVALID_MIN_TEMP = 111;
const ERR_INVALID_MAX_TEMP = 112;
const ERR_INVALID_UPDATE_PARAM = 114;
const ERR_INVALID_LOCATION = 115;
const ERR_INVALID_SENSOR_ID = 116;
const ERR_INVALID_HUMIDITY = 117;
const ERR_INVALID_READING_TYPE = 119;

interface Reading {
  readingId: number;
  temperature: number;
  humidity: number;
  timestamp: number;
  oracle: string;
  location: string;
  sensorId: string;
  status: boolean;
  readingType: string;
}

interface ReadingDetails {
  batchId: number;
  temperature: number;
  humidity: number;
  timestamp: number;
  oracle: string;
}

interface BatchRange {
  minTemp: number;
  maxTemp: number;
}

interface BatchUpdate {
  updateMinTemp: number;
  updateMaxTemp: number;
  updateTimestamp: number;
  updater: string;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class TemperatureLogMock {
  state: {
    nextReadingId: number;
    maxLogsPerBatch: number;
    oracleContract: string | null;
    alertThreshold: number;
    minGlobalTemp: number;
    maxGlobalTemp: number;
    batchLogs: Map<number, Reading[]>;
    readingDetails: Map<number, ReadingDetails>;
    batchRanges: Map<number, BatchRange>;
    batchUpdates: Map<number, BatchUpdate>;
  } = {
    nextReadingId: 0,
    maxLogsPerBatch: 10000,
    oracleContract: null,
    alertThreshold: 2,
    minGlobalTemp: -10,
    maxGlobalTemp: 8,
    batchLogs: new Map(),
    readingDetails: new Map(),
    batchRanges: new Map(),
    batchUpdates: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1ORACLE";

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextReadingId: 0,
      maxLogsPerBatch: 10000,
      oracleContract: null,
      alertThreshold: 2,
      minGlobalTemp: -10,
      maxGlobalTemp: 8,
      batchLogs: new Map(),
      readingDetails: new Map(),
      batchRanges: new Map(),
      batchUpdates: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1ORACLE";
  }

  setOracleContract(contractPrincipal: string): Result<boolean> {
    if (this.state.oracleContract !== null) {
      return { ok: false, value: false };
    }
    this.state.oracleContract = contractPrincipal;
    return { ok: true, value: true };
  }

  setMaxLogsPerBatch(newMax: number): Result<boolean> {
    if (!this.state.oracleContract) return { ok: false, value: false };
    if (newMax <= 0) return { ok: false, value: false };
    this.state.maxLogsPerBatch = newMax;
    return { ok: true, value: true };
  }

  setAlertThreshold(newThreshold: number): Result<boolean> {
    if (!this.state.oracleContract) return { ok: false, value: false };
    if (newThreshold <= 0) return { ok: false, value: false };
    this.state.alertThreshold = newThreshold;
    return { ok: true, value: true };
  }

  logTemperature(
    batchId: number,
    temperature: number,
    humidity: number,
    location: string,
    sensorId: string,
    readingType: string
  ): Result<number> {
    if (!this.state.oracleContract)
      return { ok: false, value: ERR_ORACLE_NOT_VERIFIED };
    if (this.caller !== this.state.oracleContract)
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (batchId <= 0) return { ok: false, value: ERR_INVALID_BATCH_ID };
    if (
      temperature < this.state.minGlobalTemp ||
      temperature > this.state.maxGlobalTemp
    )
      return { ok: false, value: ERR_INVALID_TEMPERATURE };
    if (humidity > 100) return { ok: false, value: ERR_INVALID_HUMIDITY };
    if (!location || location.length > 100)
      return { ok: false, value: ERR_INVALID_LOCATION };
    if (!sensorId || sensorId.length > 50)
      return { ok: false, value: ERR_INVALID_SENSOR_ID };
    if (!["ambient", "storage", "transport"].includes(readingType))
      return { ok: false, value: ERR_INVALID_READING_TYPE };
    const range = this.state.batchRanges.get(batchId);
    if (!range) return { ok: false, value: ERR_BATCH_NOT_FOUND };
    const currentLogs = this.state.batchLogs.get(batchId) || [];
    if (currentLogs.length >= this.state.maxLogsPerBatch)
      return { ok: false, value: ERR_MAX_LOGS_EXCEEDED };
    if (temperature < range.minTemp || temperature > range.maxTemp)
      return { ok: false, value: ERR_TEMP_OUT_OF_RANGE };

    const id = this.state.nextReadingId;
    this.state.readingDetails.set(id, {
      batchId,
      temperature,
      humidity,
      timestamp: this.blockHeight,
      oracle: this.caller,
    });
    currentLogs.push({
      readingId: id,
      temperature,
      humidity,
      timestamp: this.blockHeight,
      oracle: this.caller,
      location,
      sensorId,
      status: true,
      readingType,
    });
    this.state.batchLogs.set(batchId, currentLogs);
    this.state.nextReadingId++;
    return { ok: true, value: id };
  }

  getBatchLogs(batchId: number): Reading[] | null {
    return this.state.batchLogs.get(batchId) || null;
  }

  updateBatchRange(
    batchId: number,
    newMinTemp: number,
    newMaxTemp: number
  ): Result<boolean> {
    if (!this.state.oracleContract) return { ok: false, value: false };
    if (this.caller !== this.state.oracleContract)
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    const range = this.state.batchRanges.get(batchId);
    if (!range) return { ok: false, value: false };
    if (newMinTemp > this.state.maxGlobalTemp)
      return { ok: false, value: ERR_INVALID_MIN_TEMP };
    if (newMaxTemp < this.state.minGlobalTemp)
      return { ok: false, value: ERR_INVALID_MAX_TEMP };
    if (newMaxTemp <= newMinTemp)
      return { ok: false, value: ERR_INVALID_UPDATE_PARAM };

    this.state.batchRanges.set(batchId, {
      minTemp: newMinTemp,
      maxTemp: newMaxTemp,
    });
    this.state.batchUpdates.set(batchId, {
      updateMinTemp: newMinTemp,
      updateMaxTemp: newMaxTemp,
      updateTimestamp: this.blockHeight,
      updater: this.caller,
    });
    return { ok: true, value: true };
  }

  setBatchRange(
    batchId: number,
    minTemp: number,
    maxTemp: number
  ): Result<boolean> {
    if (!this.state.oracleContract) return { ok: false, value: false };
    if (this.caller !== this.state.oracleContract)
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (minTemp > this.state.maxGlobalTemp)
      return { ok: false, value: ERR_INVALID_MIN_TEMP };
    if (maxTemp < this.state.minGlobalTemp)
      return { ok: false, value: ERR_INVALID_MAX_TEMP };
    if (maxTemp <= minTemp)
      return { ok: false, value: ERR_INVALID_UPDATE_PARAM };
    if (this.state.batchRanges.has(batchId))
      return { ok: false, value: ERR_LOG_ALREADY_EXISTS };

    this.state.batchRanges.set(batchId, { minTemp, maxTemp });
    return { ok: true, value: true };
  }

  checkRange(batchId: number, temperature: number): Result<boolean> {
    const range = this.state.batchRanges.get(batchId);
    if (!range) return { ok: false, value: false };
    if (temperature >= range.minTemp && temperature <= range.maxTemp) {
      return { ok: true, value: true };
    }
    return { ok: false, value: ERR_TEMP_OUT_OF_RANGE };
  }

  getLogCount(batchId: number): Result<number> {
    const logs = this.state.batchLogs.get(batchId) || [];
    return { ok: true, value: logs.length };
  }
}

describe("TemperatureLog", () => {
  let contract: TemperatureLogMock;

  beforeEach(() => {
    contract = new TemperatureLogMock();
    contract.reset();
  });

  it("sets oracle contract successfully", () => {
    const result = contract.setOracleContract("ST1ORACLE");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.oracleContract).toBe("ST1ORACLE");
  });

  it("sets batch range successfully", () => {
    contract.setOracleContract("ST1ORACLE");
    const result = contract.setBatchRange(1, 2, 6);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const range = contract.state.batchRanges.get(1);
    expect(range?.minTemp).toBe(2);
    expect(range?.maxTemp).toBe(6);
  });

  it("logs temperature successfully", () => {
    contract.setOracleContract("ST1ORACLE");
    contract.setBatchRange(1, 2, 6);
    const result = contract.logTemperature(
      1,
      4,
      50,
      "WarehouseA",
      "Sensor001",
      "storage"
    );
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);
    const logs = contract.getBatchLogs(1);
    expect(logs?.[0].temperature).toBe(4);
    expect(logs?.[0].humidity).toBe(50);
    expect(logs?.[0].location).toBe("WarehouseA");
    expect(logs?.[0].sensorId).toBe("Sensor001");
    expect(logs?.[0].readingType).toBe("storage");
  });

  it("rejects log without oracle contract", () => {
    const result = contract.logTemperature(
      1,
      4,
      50,
      "WarehouseA",
      "Sensor001",
      "storage"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ORACLE_NOT_VERIFIED);
  });

  it("rejects log with invalid temperature", () => {
    contract.setOracleContract("ST1ORACLE");
    contract.setBatchRange(1, 2, 6);
    const result = contract.logTemperature(
      1,
      10,
      50,
      "WarehouseA",
      "Sensor001",
      "storage"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_TEMPERATURE);
  });

  it("rejects log out of range", () => {
    contract.setOracleContract("ST1ORACLE");
    contract.setBatchRange(1, 2, 6);
    const result = contract.logTemperature(
      1,
      7,
      50,
      "WarehouseA",
      "Sensor001",
      "storage"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_TEMP_OUT_OF_RANGE);
  });

  it("updates batch range successfully", () => {
    contract.setOracleContract("ST1ORACLE");
    contract.setBatchRange(1, 2, 6);
    const result = contract.updateBatchRange(1, 1, 7);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const range = contract.state.batchRanges.get(1);
    expect(range?.minTemp).toBe(1);
    expect(range?.maxTemp).toBe(7);
    const update = contract.state.batchUpdates.get(1);
    expect(update?.updateMinTemp).toBe(1);
    expect(update?.updateMaxTemp).toBe(7);
  });

  it("rejects update without range", () => {
    contract.setOracleContract("ST1ORACLE");
    const result = contract.updateBatchRange(1, 1, 7);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("checks range correctly", () => {
    contract.setOracleContract("ST1ORACLE");
    contract.setBatchRange(1, 2, 6);
    const result = contract.checkRange(1, 4);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const result2 = contract.checkRange(1, 7);
    expect(result2.ok).toBe(false);
    expect(result2.value).toBe(ERR_TEMP_OUT_OF_RANGE);
  });

  it("gets log count correctly", () => {
    contract.setOracleContract("ST1ORACLE");
    contract.setBatchRange(1, 2, 6);
    contract.logTemperature(1, 4, 50, "WarehouseA", "Sensor001", "storage");
    contract.logTemperature(1, 5, 60, "WarehouseB", "Sensor002", "transport");
    const result = contract.getLogCount(1);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(2);
  });

  it("rejects set batch range if exists", () => {
    contract.setOracleContract("ST1ORACLE");
    contract.setBatchRange(1, 2, 6);
    const result = contract.setBatchRange(1, 1, 7);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_LOG_ALREADY_EXISTS);
  });

  it("rejects invalid humidity", () => {
    contract.setOracleContract("ST1ORACLE");
    contract.setBatchRange(1, 2, 6);
    const result = contract.logTemperature(
      1,
      4,
      101,
      "WarehouseA",
      "Sensor001",
      "storage"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_HUMIDITY);
  });

  it("rejects invalid reading type", () => {
    contract.setOracleContract("ST1ORACLE");
    contract.setBatchRange(1, 2, 6);
    const result = contract.logTemperature(
      1,
      4,
      50,
      "WarehouseA",
      "Sensor001",
      "invalid"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_READING_TYPE);
  });

  it("rejects max logs exceeded", () => {
    contract.setOracleContract("ST1ORACLE");
    contract.setBatchRange(1, 2, 6);
    contract.setMaxLogsPerBatch(1);
    contract.logTemperature(1, 4, 50, "WarehouseA", "Sensor001", "storage");
    const result = contract.logTemperature(
      1,
      5,
      60,
      "WarehouseB",
      "Sensor002",
      "transport"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_LOGS_EXCEEDED);
  });

  it("parses parameters with Clarity types", () => {
    const location = stringUtf8CV("WarehouseA");
    const temp = intCV(4);
    const batchId = uintCV(1);
    expect(location.value).toBe("WarehouseA");
    expect(temp.value).toEqual(BigInt(4));
    expect(batchId.value).toEqual(BigInt(1));
  });
});
