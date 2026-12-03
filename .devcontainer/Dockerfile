FROM mcr.microsoft.com/devcontainers/javascript-node:24

# Setup aliases. Strip CR after the copy: on a Windows host the file can arrive
# with CRLF endings, and bash folds a trailing CR into the token.
COPY .bash_aliases /home/node/.bash_aliases
RUN sed -i 's/\r$//' /home/node/.bash_aliases

USER node
