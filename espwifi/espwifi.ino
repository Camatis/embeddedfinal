#include <WiFi.h>
#include <ArduinoWebsockets.h>
#include <ArduinoJson.h>

using namespace websockets;

const char* ssid = "PLDTHOMEFIBRcxH7U";
const char* password = "PLDTWIFIxqAa4";
// Your computer's IP address where the Node.js backend is running
const char* websocket_server = "192.168.1.8";
const int websocket_port = 5000; // Node.js backend default port

WebsocketsClient webSocket;

#define DIR_SMALL 18
#define STEP_SMALL 19
#define EN_SMALL 21
#define DIR_MED 22
#define STEP_MED 23
#define EN_MED 25
#define DIR_LARGE 26
#define STEP_LARGE 27
#define EN_LARGE 32
#define IR_SMALL 4
#define IR_MED 5
#define IR_LARGE 33
#define LED_PIN 2

const int STEPS_45 = 25;
const int CLEAR_DELAY = 200;

int lastDetectedSize = 0;
StaticJsonDocument<200> jsonDoc;
char jsonString[200];

void onMessageCallback(WebsocketsMessage message) {
    String data = message.data();
    Serial.print("Got Message: ");
    Serial.println(data);
    // Handle the received message here
    // You can parse JSON or process the data as needed
}

void onEventsCallback(WebsocketsEvent event, String data) {
    if(event == WebsocketsEvent::ConnectionOpened) {
        Serial.println("Connected to server!");
    } else if(event == WebsocketsEvent::ConnectionClosed) {
        Serial.println("Disconnected from server!");
    } else if(event == WebsocketsEvent::GotPing) {
        Serial.println("Got a Ping!");
    } else if(event == WebsocketsEvent::GotPong) {
        Serial.println("Got a Pong!");
    }
}

void setupWiFi() {
    Serial.println("\nConnecting to WiFi...");
    Serial.print("SSID: ");
    Serial.println(ssid);
    
    WiFi.begin(ssid, password);
    while (WiFi.status() != WL_CONNECTED) {
        delay(500);
        Serial.print(".");
    }
    Serial.println("\nWiFi connected!");
    Serial.print("ESP32's IP Address: ");
    Serial.println(WiFi.localIP());
    Serial.print("Trying to connect to WebSocket server at: ");
    Serial.print(websocket_server);
    Serial.print(":");
    Serial.println(websocket_port);
    
    connectWebSocket();
}

void connectWebSocket() {
    while(!webSocket.connect(websocket_server, websocket_port, "/")) {
        Serial.println("Failed to connect to WebSocket server... retrying in 2s");
        Serial.print("Target: ws://");
        Serial.print(websocket_server);
        Serial.print(":");
        Serial.println(websocket_port);
        delay(2000);
    }
    webSocket.onMessage(onMessageCallback);
    webSocket.onEvent(onEventsCallback);
}

void sendSensorData(int lastSize, bool small, bool med, bool large, bool ledStatus) {
    jsonDoc.clear();
    
    // Send a simpler format that both backends can understand
    jsonDoc["deviceId"] = "esp32_1";
    jsonDoc["detectedSize"] = lastSize;
        JsonObject sensors = jsonDoc.createNestedObject("sensors");
        sensors["small"] = small ? 0 : 1;    // 0 = LOW = detected
        sensors["medium"] = med ? 0 : 1;
        sensors["large"] = large ? 0 : 1;
    
    jsonDoc["ledStatus"] = ledStatus;

    serializeJson(jsonDoc, jsonString);
    webSocket.send(jsonString);
}

void setupMotor(int dirPin, int stepPin, int enPin) {
    pinMode(dirPin, OUTPUT);
    pinMode(stepPin, OUTPUT);
    pinMode(enPin, OUTPUT);
    digitalWrite(enPin, LOW);
}

void rotateMotor(int dirPin, int stepPin, bool dir, int steps, int speedDelay) {
    digitalWrite(dirPin, dir);
    for (int i = 0; i < steps; i++) {
        digitalWrite(stepPin, HIGH);
        delayMicroseconds(speedDelay);
        digitalWrite(stepPin, LOW);
        delayMicroseconds(speedDelay);
    }
}

void runGate(int dirPin, int stepPin, int enPin, int seconds, int speedDelay) {
    digitalWrite(enPin, LOW);
    rotateMotor(dirPin, stepPin, HIGH, STEPS_45, speedDelay);
    
    for (int i = 0; i < seconds; i++) {
        digitalWrite(LED_PIN, HIGH);
        delay(500);
        digitalWrite(LED_PIN, LOW);
        delay(500);
    }
    
    rotateMotor(dirPin, stepPin, LOW, STEPS_45, speedDelay);
    delay(1000);
}

void activateMotor(int size) {
    if (size == 1) {
        Serial.println("Small");
        runGate(DIR_SMALL, STEP_SMALL, EN_SMALL, 3, 2000);
    }
    else if (size == 2) {
        Serial.println("Medium");
        runGate(DIR_MED, STEP_MED, EN_MED, 5, 1500);
    }
    else if (size == 3) {
        Serial.println("Large");
        runGate(DIR_LARGE, STEP_LARGE, EN_LARGE, 7, 1000);
    }
}

void setup() {
    Serial.begin(9600);
    Serial.println("Size Grading System Ready...");
    
    setupWiFi();
    
    pinMode(IR_SMALL, INPUT);
    pinMode(IR_MED, INPUT);
    pinMode(IR_LARGE, INPUT);
    pinMode(LED_PIN, OUTPUT);
    digitalWrite(LED_PIN, LOW);
    
    setupMotor(DIR_SMALL, STEP_SMALL, EN_SMALL);
    setupMotor(DIR_MED, STEP_MED, EN_MED);
    setupMotor(DIR_LARGE, STEP_LARGE, EN_LARGE);
}

unsigned long lastUpdate = 0;
const int UPDATE_INTERVAL = 100; // Send updates every 100ms

void loop() {
    if (!webSocket.available()) {
        Serial.println("WebSocket disconnected, reconnecting...");
        connectWebSocket();
    }
    
    webSocket.poll();

    int smallDetect = digitalRead(IR_SMALL);
    int medDetect = digitalRead(IR_MED);
    int largeDetect = digitalRead(IR_LARGE);

    if (smallDetect == LOW) lastDetectedSize = max(lastDetectedSize, 1);
    if (medDetect == LOW) lastDetectedSize = max(lastDetectedSize, 2);
    if (largeDetect == LOW) lastDetectedSize = max(lastDetectedSize, 3);

    unsigned long currentMillis = millis();
    if (currentMillis - lastUpdate >= UPDATE_INTERVAL) {
        lastUpdate = currentMillis;
        sendSensorData(lastDetectedSize,
                      smallDetect == LOW,
                      medDetect == LOW,
                      largeDetect == LOW,
                      digitalRead(LED_PIN) == HIGH);
    }

    if (smallDetect == HIGH && medDetect == HIGH && largeDetect == HIGH && lastDetectedSize != 0) {
        delay(CLEAR_DELAY);
        if (digitalRead(IR_SMALL) == HIGH && digitalRead(IR_MED) == HIGH && digitalRead(IR_LARGE) == HIGH) {
            activateMotor(lastDetectedSize);
            lastDetectedSize = 0;
        }
    }

    delay(50);
}