(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-BATCH-ID u101)
(define-constant ERR-INVALID-TEMPERATURE u102)
(define-constant ERR-INVALID-TIMESTAMP u103)
(define-constant ERR-ORACLE-NOT-VERIFIED u104)
(define-constant ERR-BATCH-NOT-FOUND u105)
(define-constant ERR-TEMP-OUT-OF-RANGE u106)
(define-constant ERR-LOG-ALREADY-EXISTS u107)
(define-constant ERR-INVALID-ORACLE u108)
(define-constant ERR-MAX-LOGS-EXCEEDED u109)
(define-constant ERR-INVALID-READING-ID u110)
(define-constant ERR-INVALID-MIN-TEMP u111)
(define-constant ERR-INVALID-MAX-TEMP u112)
(define-constant ERR-UPDATE-NOT-ALLOWED u113)
(define-constant ERR-INVALID-UPDATE-PARAM u114)
(define-constant ERR-INVALID-LOCATION u115)
(define-constant ERR-INVALID-SENSOR-ID u116)
(define-constant ERR-INVALID-HUMIDITY u117)
(define-constant ERR-INVALID-STATUS u118)
(define-constant ERR-INVALID-READING-TYPE u119)
(define-constant ERR-INVALID-ALERT-THRESHOLD u120)

(define-data-var next-reading-id uint u0)
(define-data-var max-logs-per-batch uint u10000)
(define-data-var oracle-contract (optional principal) none)
(define-data-var alert-threshold uint u2)
(define-data-var min-global-temp int -10)
(define-data-var max-global-temp int 8)

(define-map batch-logs
  uint
  (list 10000
    {
      reading-id: uint,
      temperature: int,
      humidity: uint,
      timestamp: uint,
      oracle: principal,
      location: (string-utf8 100),
      sensor-id: (string-utf8 50),
      status: bool,
      reading-type: (string-utf8 20)
    }
  )
)

(define-map reading-details
  uint
  {
    batch-id: uint,
    temperature: int,
    humidity: uint,
    timestamp: uint,
    oracle: principal
  }
)

(define-map batch-ranges
  uint
  {
    min-temp: int,
    max-temp: int
  }
)

(define-map batch-updates
  uint
  {
    update-min-temp: int,
    update-max-temp: int,
    update-timestamp: uint,
    updater: principal
  }
)

(define-read-only (get-batch-logs (batch-id uint))
  (map-get? batch-logs batch-id)
)

(define-read-only (get-reading-details (reading-id uint))
  (map-get? reading-details reading-id)
)

(define-read-only (get-batch-range (batch-id uint))
  (map-get? batch-ranges batch-id)
)

(define-read-only (get-batch-updates (batch-id uint))
  (map-get? batch-updates batch-id)
)

(define-private (validate-batch-id (id uint))
  (if (> id u0)
      (ok true)
      (err ERR-INVALID-BATCH-ID))
)

(define-private (validate-temperature (temp int))
  (if (and (>= temp (var-get min-global-temp)) (<= temp (var-get max-global-temp)))
      (ok true)
      (err ERR-INVALID-TEMPERATURE))
)

(define-private (validate-humidity (hum uint))
  (if (<= hum u100)
      (ok true)
      (err ERR-INVALID-HUMIDITY))
)

(define-private (validate-timestamp (ts uint))
  (if (>= ts block-height)
      (ok true)
      (err ERR-INVALID-TIMESTAMP))
)

(define-private (validate-oracle (oracle principal))
  (if (is-eq oracle (unwrap! (var-get oracle-contract) (err ERR-ORACLE-NOT-VERIFIED)))
      (ok true)
      (err ERR-INVALID-ORACLE))
)

(define-private (validate-location (loc (string-utf8 100)))
  (if (and (> (len loc) u0) (<= (len loc) u100))
      (ok true)
      (err ERR-INVALID-LOCATION))
)

(define-private (validate-sensor-id (sid (string-utf8 50)))
  (if (and (> (len sid) u0) (<= (len sid) u50))
      (ok true)
      (err ERR-INVALID-SENSOR-ID))
)

(define-private (validate-reading-type (rtype (string-utf8 20)))
  (if (or (is-eq rtype "ambient") (is-eq rtype "storage") (is-eq rtype "transport"))
      (ok true)
      (err ERR-INVALID-READING-TYPE))
)

(define-private (validate-min-temp (min int))
  (if (<= min (var-get max-global-temp))
      (ok true)
      (err ERR-INVALID-MIN-TEMP))
)

(define-private (validate-max-temp (max int))
  (if (>= max (var-get min-global-temp))
      (ok true)
      (err ERR-INVALID-MAX-TEMP))
)

(define-public (set-oracle-contract (contract-principal principal))
  (begin
    (asserts! (is-none (var-get oracle-contract)) (err ERR-ORACLE-NOT-VERIFIED))
    (var-set oracle-contract (some contract-principal))
    (ok true)
  )
)

(define-public (set-max-logs-per-batch (new-max uint))
  (begin
    (asserts! (> new-max u0) (err ERR-INVALID-UPDATE-PARAM))
    (asserts! (is-some (var-get oracle-contract)) (err ERR-ORACLE-NOT-VERIFIED))
    (var-set max-logs-per-batch new-max)
    (ok true)
  )
)

(define-public (set-alert-threshold (new-threshold uint))
  (begin
    (asserts! (> new-threshold u0) (err ERR-INVALID-ALERT-THRESHOLD))
    (asserts! (is-some (var-get oracle-contract)) (err ERR-ORACLE-NOT-VERIFIED))
    (var-set alert-threshold new-threshold)
    (ok true)
  )
)

(define-public (log-temperature
  (batch-id uint)
  (temperature int)
  (humidity uint)
  (location (string-utf8 100))
  (sensor-id (string-utf8 50))
  (reading-type (string-utf8 20))
)
  (let (
        (next-id (var-get next-reading-id))
        (current-logs (default-to (list) (map-get? batch-logs batch-id)))
        (oracle (unwrap! (var-get oracle-contract) (err ERR-ORACLE-NOT-VERIFIED)))
        (range (unwrap! (map-get? batch-ranges batch-id) (err ERR-BATCH-NOT-FOUND)))
      )
    (asserts! (is-eq tx-sender oracle) (err ERR-NOT-AUTHORIZED))
    (try! (validate-batch-id batch-id))
    (try! (validate-temperature temperature))
    (try! (validate-humidity humidity))
    (try! (validate-location location))
    (try! (validate-sensor-id sensor-id))
    (try! (validate-reading-type reading-type))
    (asserts! (< (len current-logs) (var-get max-logs-per-batch)) (err ERR-MAX-LOGS-EXCEEDED))
    (let ((in-range (and (>= temperature (get min-temp range)) (<= temperature (get max-temp range)))))
      (if in-range
          (ok true)
          (err ERR-TEMP-OUT-OF-RANGE))
    )
    (map-set reading-details next-id
      {
        batch-id: batch-id,
        temperature: temperature,
        humidity: humidity,
        timestamp: block-height,
        oracle: tx-sender
      }
    )
    (map-set batch-logs batch-id
      (append current-logs
        {
          reading-id: next-id,
          temperature: temperature,
          humidity: humidity,
          timestamp: block-height,
          oracle: tx-sender,
          location: location,
          sensor-id: sensor-id,
          status: true,
          reading-type: reading-type
        }
      )
    )
    (var-set next-reading-id (+ next-id u1))
    (print { event: "temperature-logged", reading-id: next-id, batch-id: batch-id })
    (ok next-id)
  )
)

(define-public (update-batch-range
  (batch-id uint)
  (new-min-temp int)
  (new-max-temp int)
)
  (let ((range (map-get? batch-ranges batch-id)))
    (match range
      r
        (begin
          (asserts! (is-eq tx-sender (unwrap! (var-get oracle-contract) (err ERR-ORACLE-NOT-VERIFIED))) (err ERR-NOT-AUTHORIZED))
          (try! (validate-min-temp new-min-temp))
          (try! (validate-max-temp new-max-temp))
          (asserts! (> new-max-temp new-min-temp) (err ERR-INVALID-UPDATE-PARAM))
          (map-set batch-ranges batch-id
            {
              min-temp: new-min-temp,
              max-temp: new-max-temp
            }
          )
          (map-set batch-updates batch-id
            {
              update-min-temp: new-min-temp,
              update-max-temp: new-max-temp,
              update-timestamp: block-height,
              updater: tx-sender
            }
          )
          (print { event: "batch-range-updated", batch-id: batch-id })
          (ok true)
        )
      (err ERR-BATCH-NOT-FOUND)
    )
  )
)

(define-public (set-batch-range
  (batch-id uint)
  (min-temp int)
  (max-temp int)
)
  (begin
    (asserts! (is-eq tx-sender (unwrap! (var-get oracle-contract) (err ERR-ORACLE-NOT-VERIFIED))) (err ERR-NOT-AUTHORIZED))
    (try! (validate-min-temp min-temp))
    (try! (validate-max-temp max-temp))
    (asserts! (> max-temp min-temp) (err ERR-INVALID-UPDATE-PARAM))
    (asserts! (is-none (map-get? batch-ranges batch-id)) (err ERR-LOG-ALREADY-EXISTS))
    (map-set batch-ranges batch-id
      {
        min-temp: min-temp,
        max-temp: max-temp
      }
    )
    (ok true)
  )
)

(define-public (check-range (batch-id uint) (temperature int))
  (let ((range (unwrap! (map-get? batch-ranges batch-id) (err ERR-BATCH-NOT-FOUND))))
    (if (and (>= temperature (get min-temp range)) (<= temperature (get max-temp range)))
        (ok true)
        (err ERR-TEMP-OUT-OF-RANGE)
    )
  )
)

(define-read-only (get-log-count (batch-id uint))
  (ok (len (default-to (list) (map-get? batch-logs batch-id))))
)