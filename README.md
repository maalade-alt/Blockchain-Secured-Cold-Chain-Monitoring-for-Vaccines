# 🛡️ Blockchain-Secured Cold Chain Monitoring for Vaccines

Welcome to a revolutionary system for ensuring vaccine integrity through blockchain! This project uses the Stacks blockchain and Clarity smart contracts to monitor vaccine cold chains in real-time, leveraging IoT oracles for temperature data. It solves the critical real-world problem of vaccine spoilage due to temperature fluctuations during storage and transport, which affects millions globally and leads to health risks and economic losses.

## ✨ Features

🌡️ Real-time temperature monitoring via IoT oracles  
🔒 Immutable logging of temperature data on the blockchain  
🚨 Automated alerts for temperature breaches  
📊 Batch tracking from manufacturer to distribution  
✅ Compliance verification for regulators  
💰 Incentive tokens for reliable transporters  
🔐 Role-based access for stakeholders (manufacturers, transporters, regulators)  
📈 Analytics and reporting for supply chain optimization  

## 🛠 How It Works

This project involves 8 smart contracts written in Clarity to handle various aspects of the cold chain process. IoT devices (like sensors) feed data through trusted oracles, which interact with the blockchain to ensure transparency and tamper-proof records.

### Key Smart Contracts
1. **UserRegistry.clar**: Manages user roles and permissions (e.g., register manufacturers, transporters, regulators).  
2. **BatchRegistry.clar**: Registers new vaccine batches with details like ID, origin, and required temperature range.  
3. **OracleInterface.clar**: Handles input from IoT oracles, validating and storing temperature readings.  
4. **TemperatureLog.clar**: Stores immutable logs of temperature data points for each batch.  
5. **AlertSystem.clar**: Triggers alerts and flags breaches if temperatures go out of range.  
6. **ComplianceVerifier.clar**: Allows regulators to verify if a batch meets compliance standards based on logs.  
7. **IncentiveToken.clar**: Issues tokens to transporters for maintaining proper conditions (e.g., NFTs or fungible tokens for rewards).  
8. **AnalyticsReporter.clar**: Generates reports and analytics from logged data for stakeholders.

**For Manufacturers**  
- Register a new vaccine batch using BatchRegistry with details like batch ID, temp range, and expiry.  
- Integrate IoT sensors to start monitoring.

**For Transporters**  
- Update status via OracleInterface as the batch moves.  
- Earn incentives if no breaches occur (via IncentiveToken).

**For Regulators/Verifiers**  
- Use ComplianceVerifier to check batch history.  
- Query AnalyticsReporter for supply chain insights.

**Integration with IoT Oracles**  
- Oracles (e.g., via Chainlink or custom setups) push signed temperature data to OracleInterface.  
- If a breach is detected, AlertSystem notifies stakeholders instantly.