# syntax=docker/dockerfile:1
FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /src
COPY src ./src
COPY test.sh ./
RUN ./test.sh && mkdir out && javac -d out $(find src/main -name '*.java') && \
    jar --create --file /ledger.jar --main-class dev.dojo.ledger.Main -C out .

FROM eclipse-temurin:21-jre-alpine
RUN addgroup -S -g 10001 ledger && adduser -S -u 10001 -G ledger ledger && mkdir /data && chown ledger:ledger /data
COPY --from=build /ledger.jar /app/ledger.jar
USER 10001:10001
EXPOSE 8081
VOLUME ["/data"]
ENTRYPOINT ["java", "-jar", "/app/ledger.jar"]
CMD ["server"]
