FROM php:8.4-apache

# Production PHP settings + OPcache (compiled PHP stays in memory: faster responses, less CPU)
RUN mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini" \
 && docker-php-ext-install opcache \
 && printf 'opcache.enable=1\nopcache.memory_consumption=64\nopcache.max_accelerated_files=4000\nopcache.validate_timestamps=0\nexpose_php=0\n' > "$PHP_INI_DIR/conf.d/zz-app.ini"

# Web root = /public (config/ and storage/ stay outside, never served)
ENV APACHE_DOCUMENT_ROOT=/var/www/app/public
RUN sed -ri 's!/var/www/html!${APACHE_DOCUMENT_ROOT}!g' /etc/apache2/sites-available/*.conf \
 && printf '<Directory /var/www/app/public>\n  AllowOverride All\n  Require all granted\n</Directory>\nServerTokens Prod\nServerSignature Off\n' > /etc/apache2/conf-available/zz-app.conf \
 && a2enconf zz-app \
 && a2enmod headers expires deflate mime rewrite

WORKDIR /var/www/app
COPY . .
RUN mkdir -p storage && chown -R www-data:www-data storage

EXPOSE 80
